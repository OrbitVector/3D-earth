import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Observatory } from "@/components/Observatory";
import { GlobeCanvas } from "@/globe/GlobeCanvas";
import { indexPlaces, loadPlaces } from "@/globe/places";
import type { Place } from "@/globe/places";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [mounted, setMounted] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showBackbone, setShowBackbone] = useState(true);
  const [spinning, setSpinning] = useState(true);
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const hoveredIdRef = useRef<string | null>(null);
  const invalidateGlobeRef = useRef<(() => void) | null>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const labelNameRef = useRef<HTMLSpanElement>(null);
  const labelRegionRef = useRef<HTMLSpanElement>(null);

  const placeById = useMemo(() => indexPlaces(places), [places]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    setPlacesLoading(true);
    setPlacesError(null);
    void loadPlaces(abort.signal)
      .then((loaded) => {
        if (abort.signal.aborted) return;
        setPlaces(loaded);
        setPlacesLoading(false);
      })
      .catch((err: unknown) => {
        if (abort.signal.aborted) return;
        setPlacesError(err instanceof Error ? err.message : "登陆站数据加载失败");
        setPlacesLoading(false);
      });
    return () => {
      abort.abort();
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReducedMotion(media.matches);
      if (media.matches) setAutoRotate(false);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setFocusNonce((value) => value + 1);
  }, []);

  const clear = useCallback(() => {
    setSelectedId(null);
  }, []);

  const handleCanvasSelect = useCallback(
    (id: string | null) => {
      if (id) select(id);
      else setSelectedId(null);
    },
    [select],
  );

  const handleHover = useCallback((id: string | null) => {
    const prev = hoveredIdRef.current;
    if (prev === id) return;
    if (prev) document.getElementById(`place-${prev}`)?.classList.remove("is-hot");
    if (id) document.getElementById(`place-${id}`)?.classList.add("is-hot");
    hoveredIdRef.current = id;
    invalidateGlobeRef.current?.();
  }, []);

  const registerInvalidate = useCallback((fn: (() => void) | null) => {
    invalidateGlobeRef.current = fn;
  }, []);

  const handleReady = useCallback(() => setReady(true), []);

  return (
    <main className="stage">
      <div className="viewport">
        {mounted ? (
          <GlobeCanvas
            places={places}
            placeById={placeById}
            selectedId={selectedId}
            focusNonce={focusNonce}
            hoveredIdRef={hoveredIdRef}
            autoRotate={autoRotate}
            reducedMotion={reducedMotion}
            showBackbone={showBackbone}
            labelEl={labelRef}
            labelNameEl={labelNameRef}
            labelRegionEl={labelRegionRef}
            onSelect={handleCanvasSelect}
            onHover={handleHover}
            onSpinningChange={setSpinning}
            onRegisterInvalidate={registerInvalidate}
            onReady={handleReady}
          />
        ) : null}
        <div className={`loader${ready ? " is-done" : ""}`} aria-hidden={ready}>
          地表展开中
        </div>
        <div className="vignette" />
        <div className="pin-label" ref={labelRef}>
          <span className="pin-name" ref={labelNameRef} />
          <span className="pin-region" ref={labelRegionRef} />
        </div>
      </div>
      <Observatory
        places={places}
        placeById={placeById}
        placesLoading={placesLoading}
        placesError={placesError}
        selectedId={selectedId}
        autoRotate={autoRotate}
        spinning={spinning}
        showBackbone={showBackbone}
        reducedMotion={reducedMotion}
        onSelect={select}
        onClear={clear}
        onHover={handleHover}
        onToggleAuto={() => setAutoRotate((value) => !value)}
        onToggleBackbone={() => setShowBackbone((value) => !value)}
      />
    </main>
  );
}