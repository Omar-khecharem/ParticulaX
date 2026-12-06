import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Route,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatNumber, formatTiny } from "../../lib/format";
import { cn } from "../../utils/cn";

export interface CanvasParticle {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax?: number;
  ay?: number;
}

interface SimulationCanvasProps {
  particles: CanvasParticle[];
  trails?: ReadonlyArray<ReadonlyArray<CanvasParticle>>;
  height?: number;
  interactive?: boolean;
  className?: string;
  ariaLabel?: string;
}

interface Camera {
  zoom: number;
  panX: number;
  panY: number;
}

interface Mapping {
  cx: number;
  cy: number;
  fit: number;
  width: number;
  height: number;
}

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const INITIAL_CAMERA: Camera = { zoom: 1, panX: 0, panY: 0 };
const MAX_TRAIL_FRAMES = 10;
const MAX_TRAIL_PARTICLES = 600;

function clampZoom(value: number): number {
  return Math.min(16, Math.max(1, value));
}

function computeBounds(particles: ReadonlyArray<CanvasParticle>): Bounds | null {
  if (particles.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const particle of particles) {
    if (particle.x < minX) minX = particle.x;
    if (particle.x > maxX) maxX = particle.x;
    if (particle.y < minY) minY = particle.y;
    if (particle.y > maxY) maxY = particle.y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { minX, maxX, minY, maxY };
}

function trailParticleAt(
  frame: ReadonlyArray<CanvasParticle>,
  index: number,
): CanvasParticle | null {
  const direct = frame[index];
  if (direct && direct.index === index) return direct;
  return frame.find((particle) => particle.index === index) ?? null;
}

function worldToScreen(
  x: number,
  y: number,
  mapping: Mapping,
  camera: Camera,
): { sx: number; sy: number } {
  const scale = mapping.fit * camera.zoom;
  return {
    sx: (x - mapping.cx) * scale + mapping.width / 2 + camera.panX,
    sy: mapping.height / 2 - (y - mapping.cy) * scale + camera.panY,
  };
}

function screenToWorld(
  sx: number,
  sy: number,
  mapping: Mapping,
  camera: Camera,
): { wx: number; wy: number } {
  const scale = mapping.fit * camera.zoom;
  return {
    wx: (sx - mapping.width / 2 - camera.panX) / scale + mapping.cx,
    wy: mapping.cy - (sy - mapping.height / 2 - camera.panY) / scale,
  };
}

export function SimulationCanvas({
  particles,
  trails,
  height = 460,
  interactive = true,
  className,
  ariaLabel,
}: SimulationCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);
  const zoomRef = useRef<HTMLSpanElement | null>(null);
  const cameraRef = useRef<Camera>(INITIAL_CAMERA);
  const mappingRef = useRef<Mapping | null>(null);
  const dragRef = useRef({
    active: false,
    moved: false,
    lastX: 0,
    lastY: 0,
    startX: 0,
    startY: 0,
  });
  const renderRef = useRef<() => void>(() => undefined);
  const rafRef = useRef<number | null>(null);

  const [size, setSize] = useState({ width: 1, height: 1 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showTrails, setShowTrails] = useState(true);

  const bounds = useMemo(() => computeBounds(particles), [particles]);
  const usableTrails = useMemo(() => {
    if (!trails) return [];
    return trails.filter((frame) => frame.length > 0).slice(-MAX_TRAIL_FRAMES);
  }, [trails]);
  const trailsAvailable = usableTrails.length > 1;
  const drawTrails = trailsAvailable && showTrails;

  const selectedParticle = useMemo(
    () => (selectedIndex === null ? null : particles.find((particle) => particle.index === selectedIndex) ?? null),
    [particles, selectedIndex],
  );

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      renderRef.current();
    });
  }, []);

  const updateZoomLabel = useCallback(() => {
    if (zoomRef.current) {
      zoomRef.current.textContent = `${formatNumber(cameraRef.current.zoom, 2)}×`;
    }
  }, []);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.floor(size.width * dpr));
    const pixelHeight = Math.max(1, Math.floor(size.height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${size.width}px`;
      canvas.style.height = `${size.height}px`;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, size.width, size.height);
    context.fillStyle = "#060c16";
    context.fillRect(0, 0, size.width, size.height);

    if (!bounds) {
      mappingRef.current = null;
      return;
    }

    const camera = cameraRef.current;
    const worldWidth = Math.max(bounds.maxX - bounds.minX, 1);
    const worldHeight = Math.max(bounds.maxY - bounds.minY, 1);
    const padding = Math.min(36, Math.max(18, Math.min(size.width, size.height) * 0.08));
    const fit = Math.min(
      Math.max(1, size.width - padding * 2) / worldWidth,
      Math.max(1, size.height - padding * 2) / worldHeight,
    );
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    const mapping: Mapping = { cx, cy, fit, width: size.width, height: size.height };
    mappingRef.current = mapping;

    const scale = fit * camera.zoom;
    const toScreenX = (x: number) => (x - cx) * scale + size.width / 2 + camera.panX;
    const toScreenY = (y: number) => size.height / 2 - (y - cy) * scale + camera.panY;

    context.strokeStyle = "rgba(148, 163, 184, 0.09)";
    context.lineWidth = 1;
    const stepX = worldWidth > 160 ? 50 : worldWidth > 60 ? 20 : worldWidth > 20 ? 10 : 5;
    const stepY = worldHeight > 160 ? 50 : worldHeight > 60 ? 20 : worldHeight > 20 ? 10 : 5;
    const gridStartX = Math.ceil(bounds.minX / stepX) * stepX;
    const gridStartY = Math.ceil(bounds.minY / stepY) * stepY;
    for (let x = gridStartX; x <= bounds.maxX; x += stepX) {
      const sx = toScreenX(x);
      if (sx < 0 || sx > size.width) continue;
      context.beginPath();
      context.moveTo(sx, 0);
      context.lineTo(sx, size.height);
      context.stroke();
    }
    for (let y = gridStartY; y <= bounds.maxY; y += stepY) {
      const sy = toScreenY(y);
      if (sy < 0 || sy > size.height) continue;
      context.beginPath();
      context.moveTo(0, sy);
      context.lineTo(size.width, sy);
      context.stroke();
    }

    if (drawTrails) {
      const stride = Math.max(1, Math.ceil(particles.length / MAX_TRAIL_PARTICLES));
      context.lineWidth = 0.75;
      context.globalAlpha = 0.16;
      context.strokeStyle = "#38bdf8";
      context.beginPath();
      for (let index = 0; index < particles.length; index += stride) {
        const particleIndex = particles[index].index;
        let started = false;
        for (const frame of usableTrails) {
          const sample = trailParticleAt(frame, particleIndex);
          if (!sample) continue;
          const sx = toScreenX(sample.x);
          const sy = toScreenY(sample.y);
          if (!started) {
            context.moveTo(sx, sy);
            started = true;
          } else {
            context.lineTo(sx, sy);
          }
        }
      }
      context.stroke();
      context.globalAlpha = 1;

      if (selectedParticle) {
        context.lineWidth = 1.6;
        context.strokeStyle = "rgba(103, 232, 249, 0.85)";
        context.beginPath();
        let started = false;
        for (const frame of usableTrails) {
          const sample = trailParticleAt(frame, selectedParticle.index);
          if (!sample) continue;
          const sx = toScreenX(sample.x);
          const sy = toScreenY(sample.y);
          if (!started) {
            context.moveTo(sx, sy);
            started = true;
          } else {
            context.lineTo(sx, sy);
          }
        }
        context.stroke();
      }
    }

    let maxSpeed = 0;
    for (const particle of particles) {
      const speed = Math.hypot(particle.vx, particle.vy);
      if (speed > maxSpeed) maxSpeed = speed;
    }

    const useSquares = particles.length > 4500;
    const radius = particles.length > 1600 ? 1.6 : particles.length > 500 ? 2 : 2.6;
    context.globalAlpha = 0.92;
    for (const particle of particles) {
      const sx = toScreenX(particle.x);
      const sy = toScreenY(particle.y);
      if (sx < -4 || sx > size.width + 4 || sy < -4 || sy > size.height + 4) continue;
      const speed = Math.hypot(particle.vx, particle.vy);
      const ratio = maxSpeed > 0 ? Math.min(1, speed / maxSpeed) : 0;
      const lightness = 52 + ratio * 18;
      context.fillStyle = `hsl(${188 + ratio * 72} 92% ${lightness}%)`;
      if (useSquares) {
        context.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
      } else {
        context.beginPath();
        context.arc(sx, sy, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;

    if (selectedParticle) {
      const sx = toScreenX(selectedParticle.x);
      const sy = toScreenY(selectedParticle.y);
      context.beginPath();
      context.arc(sx, sy, 6.5, 0, Math.PI * 2);
      context.strokeStyle = "rgba(248, 250, 252, 0.95)";
      context.lineWidth = 1.5;
      context.stroke();
      context.beginPath();
      context.arc(sx, sy, 2, 0, Math.PI * 2);
      context.fillStyle = "#f8fafc";
      context.fill();
    }
  }, [bounds, drawTrails, particles, selectedParticle, size, usableTrails]);

  useEffect(() => {
    renderRef.current = drawScene;
    scheduleRender();
  }, [drawScene, scheduleRender]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      const next = {
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
      };
      setSize((current) =>
        current.width === next.width && current.height === next.height ? current : next,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!interactive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const mapping = mappingRef.current;
      if (!mapping) return;
      const camera = cameraRef.current;
      const factor = event.deltaY < 0 ? 1.16 : 1 / 1.16;
      const nextZoom = clampZoom(camera.zoom * factor);
      if (nextZoom === camera.zoom) return;

      const rect = canvas.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      const scale = mapping.fit * camera.zoom;
      const worldX = (mx - mapping.width / 2 - camera.panX) / scale + mapping.cx;
      const worldY = mapping.cy - (my - mapping.height / 2 - camera.panY) / scale;
      const nextScale = mapping.fit * nextZoom;
      cameraRef.current = {
        zoom: nextZoom,
        panX: mx - mapping.width / 2 - (worldX - mapping.cx) * nextScale,
        panY: my - mapping.height / 2 + (worldY - mapping.cy) * nextScale,
      };
      updateZoomLabel();
      scheduleRender();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [interactive, scheduleRender, updateZoomLabel]);

  const zoomBy = (factor: number) => {
    cameraRef.current = {
      ...cameraRef.current,
      zoom: clampZoom(cameraRef.current.zoom * factor),
    };
    updateZoomLabel();
    scheduleRender();
  };

  const resetView = () => {
    cameraRef.current = INITIAL_CAMERA;
    updateZoomLabel();
    scheduleRender();
  };

  const toggleFullscreen = async () => {
    const element = containerRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (element.requestFullscreen) {
        await element.requestFullscreen();
      }
    } catch {
      // fullscreen can be refused by the browser; keep the inline view
    }
  };

  const updatePointerReadout = (mx: number, my: number) => {
    const mapping = mappingRef.current;
    if (!mapping || !coordsRef.current) return;
    const { wx, wy } = screenToWorld(mx, my, mapping, cameraRef.current);
    coordsRef.current.textContent = `x ${formatNumber(wx, 2)} · y ${formatNumber(wy, 2)}`;
  };

  const selectParticleAt = (mx: number, my: number) => {
    const mapping = mappingRef.current;
    if (!mapping) return;
    const camera = cameraRef.current;
    let closest: CanvasParticle | null = null;
    let closestDistance = 11;
    for (const particle of particles) {
      const { sx, sy } = worldToScreen(particle.x, particle.y, mapping, camera);
      const distance = Math.hypot(sx - mx, sy - my);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = particle;
      }
    }
    setSelectedIndex(closest ? closest.index : null);
  };

  const isEmpty = particles.length === 0;

  return (
    <div
      ref={containerRef}
      style={{ height: isFullscreen ? "100vh" : height }}
      className={cn(
        "relative w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#060c16]",
        isFullscreen && "h-screen rounded-none border-0",
        className,
      )}
    >
      {isEmpty ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03]">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
          </span>
          <p className="text-sm text-slate-400">Aucune particule à afficher</p>
          <p className="max-w-xs text-xs text-slate-600">
            Le canvas ne dessine que les positions réellement fournies par le moteur Java.
          </p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          role="img"
          tabIndex={interactive ? 0 : -1}
          aria-label={
            ariaLabel ??
            `Visualisation de ${particles.length} particules. Molette pour zoomer, glisser pour déplacer, cliquer pour sélectionner une particule.`
          }
          onKeyDown={(event) => {
            if (!interactive) return;
            if (event.key === "+" || event.key === "=") {
              event.preventDefault();
              zoomBy(1.2);
            } else if (event.key === "-") {
              event.preventDefault();
              zoomBy(1 / 1.2);
            } else if (event.key === "0") {
              event.preventDefault();
              resetView();
            } else if (event.key === "Escape") {
              setSelectedIndex(null);
            }
          }}
          onPointerDown={(event) => {
            if (!interactive) return;
            const canvas = canvasRef.current;
            if (!canvas) return;
            canvas.setPointerCapture(event.pointerId);
            dragRef.current = {
              active: true,
              moved: false,
              lastX: event.clientX,
              lastY: event.clientY,
              startX: event.clientX,
              startY: event.clientY,
            };
          }}
          onPointerMove={(event) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const mx = event.clientX - rect.left;
            const my = event.clientY - rect.top;
            updatePointerReadout(mx, my);

            if (!interactive || !dragRef.current.active) return;
            const drag = dragRef.current;
            const dx = event.clientX - drag.lastX;
            const dy = event.clientY - drag.lastY;
            if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 3) {
              drag.moved = true;
            }
            if (!drag.moved) return;
            drag.lastX = event.clientX;
            drag.lastY = event.clientY;
            if (dx === 0 && dy === 0) return;
            cameraRef.current = {
              ...cameraRef.current,
              panX: cameraRef.current.panX + dx,
              panY: cameraRef.current.panY + dy,
            };
            scheduleRender();
          }}
          onPointerUp={(event) => {
            if (!interactive) return;
            const drag = dragRef.current;
            drag.active = false;
            if (drag.moved) return;
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            selectParticleAt(event.clientX - rect.left, event.clientY - rect.top);
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
            if (coordsRef.current) {
              coordsRef.current.textContent = "x — · y —";
            }
          }}
          className={cn(
            "h-full w-full touch-none outline-none",
            interactive && "cursor-crosshair active:cursor-grabbing",
          )}
        />
      )}

      {!isEmpty ? (
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-2.5 top-2.5 rounded-md border border-white/10 bg-night-900/80 px-2 py-1 font-mono text-[10px] tabular-nums text-slate-400 backdrop-blur-sm">
            <span ref={coordsRef}>x — · y —</span>
            <span className="ml-2 text-slate-600">·</span>
            <span ref={zoomRef} className="ml-2 text-slate-500">
              1,00×
            </span>
          </div>

          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-md border border-white/10 bg-night-900/80 px-2 py-1 backdrop-blur-sm">
            <span className="font-mono text-[10px] text-slate-500">vitesse</span>
            <span className="h-1.5 w-16 rounded-full bg-gradient-to-r from-cyan-400 to-violet-400" />
            <span className="font-mono text-[10px] text-slate-500">max</span>
          </div>

          {selectedParticle ? (
            <div className="pointer-events-auto absolute right-2.5 top-12 w-[11.5rem] rounded-lg border border-white/10 bg-night-900/90 p-2.5 shadow-lg backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="mono-label">Particule {selectedParticle.index}</span>
                <button
                  type="button"
                  onClick={() => setSelectedIndex(null)}
                  aria-label="Désélectionner la particule"
                  className="rounded p-0.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums">
                <div>
                  <dt className="text-slate-600">x</dt>
                  <dd className="text-slate-300">{formatTiny(selectedParticle.x)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">y</dt>
                  <dd className="text-slate-300">{formatTiny(selectedParticle.y)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">vx</dt>
                  <dd className="text-slate-300">{formatTiny(selectedParticle.vx)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">vy</dt>
                  <dd className="text-slate-300">{formatTiny(selectedParticle.vy)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">|v|</dt>
                  <dd className="text-cyan-200">
                    {formatTiny(Math.hypot(selectedParticle.vx, selectedParticle.vy))}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">|a|</dt>
                  <dd className="text-slate-300">
                    {selectedParticle.ax !== undefined && selectedParticle.ay !== undefined
                      ? formatTiny(Math.hypot(selectedParticle.ax, selectedParticle.ay))
                      : "—"}
                  </dd>
                </div>
              </dl>
              {selectedParticle.ax === undefined ? (
                <p className="mt-1.5 text-[9px] leading-3 text-slate-600">
                  Accélération disponible sur le résultat final uniquement.
                </p>
              ) : null}
            </div>
          ) : null}

          {interactive ? (
            <div className="pointer-events-auto absolute right-2.5 top-2.5 flex items-center gap-0.5 rounded-lg border border-white/10 bg-night-900/85 p-1 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => zoomBy(1.25)}
                aria-label="Zoomer"
                title="Zoomer"
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => zoomBy(1 / 1.25)}
                aria-label="Dézoomer"
                title="Dézoomer"
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetView}
                aria-label="Réinitialiser la vue"
                title="Réinitialiser la vue"
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <span aria-hidden className="mx-0.5 h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={() => setShowTrails((value) => !value)}
                aria-label="Afficher ou masquer les trajectoires réelles"
                aria-pressed={drawTrails}
                disabled={!trailsAvailable}
                title={
                  trailsAvailable
                    ? "Afficher ou masquer les trajectoires échantillonnées depuis les snapshots réels"
                    : "Aucune trajectoire disponible : il faut au moins deux snapshots successifs"
                }
                className={cn(
                  "rounded-md p-1.5 transition",
                  drawTrails
                    ? "bg-cyan-400/15 text-cyan-200"
                    : "text-slate-300 hover:bg-white/10 hover:text-white",
                  !trailsAvailable && "cursor-not-allowed text-slate-700 hover:bg-transparent",
                )}
              >
                <Route className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? "Quitter le plein écran" : "Afficher en plein écran"}
                title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          ) : null}

          {drawTrails ? (
            <div className="absolute bottom-9 left-2.5 rounded-md border border-white/10 bg-night-900/80 px-2 py-0.5 text-[9px] text-slate-500 backdrop-blur-sm">
              trajectoires réelles · {usableTrails.length} frames
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
