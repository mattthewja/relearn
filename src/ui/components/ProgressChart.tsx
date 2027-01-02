// One average line for all shown topics, over a thin line for each of them.
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { ProgressDto } from '../../application/dto';
import { dashesFor, dayTicks, MAX_NAMED, nearest, spread, xScale, yScale, type Plot } from '../chart';
import { countResults, dayMonth, periodText, shortDate } from '../format';
import { SubjectDot } from './Mark';

const HEIGHT = 230;
const LABEL_WIDTH = 132;

interface Props {
  progress: ProgressDto;
  noun: 'review' | 'answer';
  /** The topic pointed at in the list below. */
  highlighted: string | null;
}

export function ProgressChart({ progress, noun, highlighted }: Props) {
  const { topics, average, from, today, unit } = progress;
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const measure = () => setWidth(box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const alone = topics.length === 1;
  const few = topics.length <= MAX_NAMED;
  const dashes = dashesFor(topics.map((t) => t.subjectColor));
  const labelled = few && !alone && width >= 420;
  const plot: Plot = { left: 42, right: Math.max(width - (labelled ? LABEL_WIDTH : 12), 60), top: 12, bottom: HEIGHT - 26 };
  const x = xScale(from, today, plot);
  const y = yScale(plot);
  const path = (points: readonly (readonly [number, number])[]) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');

  const lines = topics.map((t) => ({ ...t, at: t.points.map((p) => [x(p.from, p.to), y(p.percent)] as const) }));
  const stopAt = average.map((s) => [x(s.from, s.to), y(s.percent)] as const);
  const stop = at === null ? undefined : average[at];
  const inStop = stop && !alone ? topics.flatMap((t) => t.points.filter((p) => p.to === stop.to).map((p) => ({ ...t, percent: p.percent }))) : [];
  const labelY = spread(lines.map((l) => l.at.at(-1)![1]), 15, plot.top, plot.bottom);

  function point(e: PointerEvent<SVGSVGElement>) {
    if (average.length > 0) setAt(nearest(stopAt.map(([px]) => px), e.clientX - e.currentTarget.getBoundingClientRect().left));
  }

  return (
    <div className="chart" ref={boxRef}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}
          aria-label={`Graph from ${shortDate(from, today)} to today. The same numbers are in the lists below.`}>
          {[0, 50, 100].map((percent) => (
            <g key={percent}>
              <line className="grid" x1={plot.left} x2={plot.right} y1={y(percent)} y2={y(percent)} />
              <text x={plot.left - 8} y={y(percent)} dy="0.35em" textAnchor="end">{percent}%</text>
            </g>
          ))}
          {dayTicks(from, today, width < 420 ? 3 : 5).map((day, i, all) => (
            <text key={day} x={x(day)} y={HEIGHT - 8} textAnchor={all.length === 1 ? 'middle' : i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'}>
              {dayMonth(day, from, today)}
            </text>
          ))}
          {stop && <line className="crosshair" x1={stopAt[at!]![0]} x2={stopAt[at!]![0]} y1={plot.top} y2={plot.bottom} />}
          {lines.map((line, i) => (
            <g key={line.id} data-subject={line.subjectColor ?? 'none'}
              className={`topic-line${few || line.id === highlighted ? ' strong' : ''}${highlighted !== null && line.id !== highlighted ? ' dim' : ''}`}>
              <path d={path(line.at)} strokeDasharray={dashes[i]} />
              {line.at.map(([px, py], k) => <circle key={k} cx={px} cy={py} r={few || line.id === highlighted ? 4 : 2.5} />)}
              {labelled && (
                <>
                  <path d={`M${plot.right + 10} ${labelY[i]}h22`} strokeDasharray={dashes[i]} />
                  <text x={plot.right + 38} y={labelY[i]} dy="0.35em">{shorten(line.name)}</text>
                </>
              )}
            </g>
          ))}
          {!alone && (
            <g className={`average-line${highlighted !== null ? ' dim' : ''}`}>
              <path d={path(stopAt)} />
              {stopAt.map(([px, py], k) => <circle key={k} cx={px} cy={py} r={k === at ? 5.5 : 4} />)}
            </g>
          )}
        </svg>
      )}
      {stop && (
        <div className="chart-tip" style={stopAt[at!]![0] < width / 2 ? { left: stopAt[at!]![0] + 12 } : { right: width - stopAt[at!]![0] + 12 }}>
          <div>{periodText(stop.from, stop.to, unit, today)}</div>
          <div><strong>{stop.percent}%</strong> · {countResults(stop.count, noun)}</div>
          {inStop.slice(0, 5).map((t) => <div key={t.id} className="tip-topic"><SubjectDot color={t.subjectColor} /><span>{t.name}</span><span>{t.percent}%</span></div>)}
          {inStop.length > 5 && <div className="muted">and {inStop.length - 5} more</div>}
        </div>
      )}
    </div>
  );
}

const shorten = (name: string) => (name.length > 14 ? `${name.slice(0, 13).trimEnd()}…` : name);
