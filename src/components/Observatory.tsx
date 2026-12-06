import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { formatCoord } from "@/globe/places";
import type { Place } from "@/globe/places";

const ROW_HEIGHT = 48;
const OVERSCAN = 6;

type Props = {
  places: readonly Place[];
  placeById: ReadonlyMap<string, Place>;
  placesLoading: boolean;
  placesError: string | null;
  selectedId: string | null;
  autoRotate: boolean;
  spinning: boolean;
  showBackbone: boolean;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
  onClear: () => void;
  onHover: (id: string | null) => void;
  onToggleAuto: () => void;
  onToggleBackbone: () => void;
};

type PlaceRowProps = {
  place: Place;
  active: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

const PlaceRow = memo(function PlaceRow({
  place,
  active,
  onSelect,
  onHover,
}: PlaceRowProps) {
  return (
    <li className="place-item">
      <button
        type="button"
        id={`place-${place.id}`}
        className={`place${active ? " is-active" : ""}`}
        aria-current={active ? "true" : undefined}
        onClick={() => onSelect(place.id)}
        onMouseEnter={() => onHover(place.id)}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(place.id)}
        onBlur={() => onHover(null)}
      >
        <span className="place-name">{place.name}</span>
        <span className="place-region">{place.region}</span>
      </button>
    </li>
  );
});

export function Observatory({
  places,
  placeById,
  placesLoading,
  placesError,
  selectedId,
  autoRotate,
  spinning,
  showBackbone,
  reducedMotion,
  onSelect,
  onClear,
  onHover,
  onToggleAuto,
  onToggleBackbone,
}: Props) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(384);

  const filteredPlaces = useMemo(() => {
    if (!normalizedQuery) return places;
    return places.filter(
      (place) =>
        place.name.toLowerCase().includes(normalizedQuery) ||
        place.region.toLowerCase().includes(normalizedQuery),
    );
  }, [places, normalizedQuery]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const updateHeight = () => setViewportHeight(el.clientHeight || 384);
    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [placesLoading, placesError, filteredPlaces.length]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [normalizedQuery]);

  useEffect(() => {
    if (!selectedId || !listRef.current) return;
    const idx = filteredPlaces.findIndex((place) => place.id === selectedId);
    if (idx < 0) return;
    const el = listRef.current;
    const top = idx * ROW_HEIGHT;
    const bottom = top + ROW_HEIGHT;
    if (top < el.scrollTop || bottom > el.scrollTop + el.clientHeight) {
      el.scrollTo({
        top: Math.max(0, top - el.clientHeight / 2 + ROW_HEIGHT / 2),
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  }, [selectedId, filteredPlaces, reducedMotion]);

  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIdx = Math.min(filteredPlaces.length, startIdx + visibleCount);
  const topPad = startIdx * ROW_HEIGHT;
  const bottomPad = Math.max(0, (filteredPlaces.length - endIdx) * ROW_HEIGHT);
  const visiblePlaces = filteredPlaces.slice(startIdx, endIdx);

  const selected = selectedId ? placeById.get(selectedId) : undefined;
  const status = !autoRotate ? "自转已关闭" : spinning ? "正在自转" : "自转已暂停";

  const countText = placesLoading
    ? "加载中…"
    : placesError
      ? "加载失败"
      : normalizedQuery
        ? `${filteredPlaces.length} / ${places.length}`
        : `${places.length}`;

  return (
    <aside className="panel" aria-label="骨干网端点">
      <div className="panel-head">
        <p className="eyebrow">夜色地球仪</p>
        <h1>观象</h1>
        <p className="lede">拖动旋转。点选端点，镜头会缓缓靠近。</p>
        <div className="status-row">
          <p className="status" aria-live="polite">
            {status}
          </p>
          <button
            type="button"
            className="btn btn-quiet"
            aria-pressed={autoRotate}
            onClick={onToggleAuto}
          >
            {autoRotate ? "暂停自转" : "继续自转"}
          </button>
        </div>
        <div className="layer-row">
          <p className="list-label" id="layer-label">
            图层
          </p>
          <button
            type="button"
            className={`layer-toggle${showBackbone ? " is-on" : ""}`}
            aria-pressed={showBackbone}
            aria-describedby="layer-note"
            onClick={onToggleBackbone}
          >
            <span className="layer-swatch" aria-hidden="true" />
            海底光缆
          </button>
          <p className="layer-note" id="layer-note">
            TeleGeography Submarine Cable Map 公开路线，沿球面插值。
          </p>
        </div>
      </div>

      <div className={`detail${selected ? " is-open" : ""}`}>
        <div className="detail-clip">
          {selected ? (
            <div className="detail-card">
              <h2>{selected.name}</h2>
              <p className="region">{selected.region}</p>
              <p className="blurb">{selected.blurb}</p>
              <p className="coords">{formatCoord(selected.lat, selected.lng)}</p>
              <button type="button" className="btn btn-solid" onClick={onClear}>
                回到全貌
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="list-head">
        <p className="list-label" id="place-list-label">
          海缆登陆站
        </p>
        <span className="list-count" aria-live="polite">
          {countText}
        </span>
      </div>
      <div className="search-row">
        <input
          type="search"
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索登陆站或国家/地区…"
          aria-label="搜索海缆登陆站"
        />
      </div>
      {placesError ? (
        <p className="list-empty" role="status">
          无法加载登陆站数据（{placesError}）
        </p>
      ) : placesLoading ? (
        <p className="list-empty" role="status">
          正在载入全球登陆站…
        </p>
      ) : filteredPlaces.length === 0 ? (
        <p className="list-empty" role="status">
          未找到匹配的登陆站
        </p>
      ) : (
        <div
          ref={listRef}
          className="place-list"
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <ul
            className="place-list-inner"
            aria-labelledby="place-list-label"
            style={{ paddingTop: `${topPad}px`, paddingBottom: `${bottomPad}px` }}
          >
            {visiblePlaces.map((place) => (
              <PlaceRow
                key={place.id}
                place={place}
                active={place.id === selectedId}
                onSelect={onSelect}
                onHover={onHover}
              />
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
