import { useEffect, useMemo, useRef, useState } from 'react';
import { splitSeat } from '../utils.js';

const STATUS_LABEL = { EMPTY: '예매 가능', RESERVED: '예매됨', CANCELLED: '취소표' };

/** 줄 이름 순서: A … Z 다음에 AA, AB … (글자 수가 짧은 줄이 먼저) */
const byRowName = (a, b) => a.length - b.length || a.localeCompare(b);

/** 손가락으로 누르는 화면인지 — 좌석을 너무 작게 줄이지 않고 옆으로 밀어 보게 한다 */
const coarsePointer = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/**
 * 좌석 배치도 — 공연장처럼 무대를 중심으로 부채꼴(아레나)로 그린다.
 * 열마다 좌석 수가 달라도 되고, 열은 가운데 정렬 · 통로 · 바깥쪽일수록 아래로 휘는 호(弧) 모양.
 * 좌석 크기는 칸 너비에 맞춰 줄이고, 더 줄일 수 없으면(좌석이 아주 많거나 휴대폰) 배치도를 옆으로 밀어 본다.
 * seats: [{seatId, seatNumber, gradeName, price, status}]
 * selectable(seat) → 고를 수 있는 좌석인지, selected → 선택한 seatId
 */
export default function SeatMap({ seats, selected, onSelect, selectable, compact = false }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(720);

  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const rows = useMemo(() => {
    const map = new Map();
    for (const s of seats) {
      const { row, num } = splitSeat(s.seatNumber);
      if (!map.has(row)) map.set(row, []);
      map.get(row).push({ ...s, num });
    }
    return [...map.entries()]
      .sort((a, b) => byRowName(a[0], b[0]))
      .map(([row, list]) => [row, list.sort((a, b) => a.num - b.num)]);
  }, [seats]);

  const maxLen = rows.length ? Math.max(...rows.map(([, l]) => l.length)) : 0;
  const labelW = Math.max(22, 10 + 9 * Math.max(...rows.map(([r]) => r.length), 1));
  const aisles = maxLen >= 20 ? 2 : maxLen >= 8 ? 1 : 0;      // 넓은 공연장은 통로 둘(3구역), 보통은 가운데 통로 하나
  const aisleW = 1.2;                                          // 통로 너비 (좌석 너비 배수)
  const maxSize = compact ? 24 : 32;
  const minSize = compact ? 12 : coarsePointer() ? 22 : 18;    // 이보다 작아지면 줄이지 않고 옆으로 민다
  const rowGap = 8;
  const edge = 10;                                             // 끝 좌석이 기울어 조금 튀어나오는 만큼
  /** 좌석 크기가 size일 때 배치도 전체 너비 */
  const widthFor = (size) => {
    const gap = size >= 20 ? 3 : 2;
    return (labelW + rowGap) * 2 + maxLen * size + gap * (maxLen - 1) + aisles * Math.round(size * aisleW) + edge * 2;
  };
  let size = maxSize;
  while (size > minSize && widthFor(size) > width) size -= 1;
  const gap = size >= 20 ? 3 : 2;
  const need = widthFor(size);
  const scrolls = need > width + 1;                            // 가장 작게 해도 넘치면 옆으로 밀어 본다
  const small = size < 24;
  const tiny = size < 15;                                      // 번호를 쓸 자리가 없다 — 누르면 오른쪽에 번호가 나온다

  // 옆으로 밀어 보는 배치도는 처음에 가운데(무대 정면)를 보여 준다
  useEffect(() => {
    const el = ref.current;
    if (el && scrolls) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [scrolls, need]);

  // 좌석이 아직 없을 때도 같은 틀을 그린다 — 틀이 바뀌면 너비를 재는 관찰이 끊겨 좌석이 넘치게 그려진다
  if (!seats.length) return <div className="seatmap" ref={ref}><div className="empty">등록된 좌석이 없습니다</div></div>;

  // 좌석이 많을수록 덜 휘고 덜 기운다 (촘촘한 좌석이 서로 겹치지 않게)
  const tilt = Math.min(11, 150 / maxLen);
  const bend = Math.min(size * 1.3, 26);

  return (
    <div className={`seatmap arena ${compact ? 'compact' : ''} ${scrolls ? 'scrolls' : ''}`} ref={ref} style={{ '--seat': `${size}px`, '--gap': `${gap}px`, '--label': `${labelW}px` }}>
      <div className="seatmap-inner" style={{ width: scrolls ? need : undefined }}>
      <div className="stage-wrap">
        <div className="stage">STAGE</div>
      </div>
      {rows.map(([row, list], ri) => {
        const n = list.length;
        const half = (n - 1) / 2 || 1;
        const amp = bend * (n / maxLen);                 // 넓은 열일수록 더 많이 휜다
        // 이 인덱스 앞에 통로
        const aisleAt = aisles === 2 ? [Math.round(n / 3), Math.round((n * 2) / 3)] : aisles === 1 ? [Math.ceil(n / 2)] : [];
        return (
          <div className="seat-row" key={row} style={{ marginBottom: ri === rows.length - 1 ? Math.round(amp) + 4 : gap + 2 + Math.round(amp * 0.2) }}>
            <span className="row-label" style={{ transform: `translateY(${Math.round(amp)}px)` }}>{row}</span>
            <div className="seat-cells">
              {list.map((s, i) => {
                const x = (i - (n - 1) / 2) / half;      // -1 … 1
                const can = selectable ? selectable(s) : s.status === 'EMPTY';
                const cls = ['seat', s.status.toLowerCase(), can ? 'can' : 'no', selected === s.seatId ? 'selected' : '',
                  `grade-${(s.gradeName || '').toLowerCase()}`, small ? 'small' : '', tiny ? 'tiny' : ''].join(' ');
                return (
                  <button
                    key={s.seatId}
                    type="button"
                    className={cls}
                    disabled={!can}
                    title={`${s.seatNumber} · ${s.gradeName}석 · ${STATUS_LABEL[s.status] || s.status}`}
                    aria-label={`${s.seatNumber} ${s.gradeName}석 ${STATUS_LABEL[s.status] || s.status}`}
                    aria-pressed={selected === s.seatId}
                    onClick={() => can && onSelect && onSelect(s)}
                    style={{
                      marginLeft: i > 0 && aisleAt.includes(i) ? `${Math.round(size * aisleW)}px` : undefined,
                      transform: `translateY(${(x * x * amp).toFixed(1)}px) rotate(${(x * tilt).toFixed(1)}deg)`,
                    }}
                  >
                    {s.num}
                  </button>
                );
              })}
            </div>
            <span className="row-label" style={{ transform: `translateY(${Math.round(amp)}px)` }}>{row}</span>
          </div>
        );
      })}
      </div>
      {scrolls && <p className="seatmap-hint">좌석이 많아 배치도를 좌우로 밀어서 볼 수 있습니다</p>}
      <div className="seat-legend">
        <span><i className="seat empty can" /> 예매 가능</span>
        <span><i className="seat reserved" /> 예매됨</span>
        <span><i className="seat cancelled" /> 취소표 (재배정 중)</span>
        <span><i className="seat selected can" /> 선택</span>
      </div>
    </div>
  );
}
