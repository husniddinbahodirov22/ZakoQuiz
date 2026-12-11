import React, { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Palette,
  Sparkles,
  Type,
  X,
} from "lucide-react";

interface SvgBadgeStudioModalProps {
  isOpen: boolean;
  initialWinnerName?: string;
  initialWinnerScore?: number;
  onClose: () => void;
}

interface LayerInfo {
  index: number;
  id: string;
  label: string;
  visible: boolean;
}

interface TextItemInfo {
  index: number;
  content: string;
}

function createTemplateSvg(
  template: "trophy" | "shield" | "code",
  winnerName: string,
  winnerScore: number
): string {
  const safeName = winnerName.replace(/[<>&"']/g, "");
  if (template === "shield") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <g id="layer-fon" data-label="Orqa fon">
    <rect width="400" height="400" rx="32" fill="#2A0B68" />
    <circle cx="200" cy="200" r="160" fill="#46178F" opacity="0.7" />
  </g>
  <g id="layer-qalqon" data-label="Gerb qalqoni">
    <path d="M200 52 L320 96 V202 C320 278 268 332 200 356 C132 332 80 278 80 202 V96 Z" fill="#1368CE" stroke="#FFD54F" stroke-width="8" />
  </g>
  <g id="layer-yulduz" data-label="Markaziy yulduz">
    <path d="M200 105 L220 152 L270 156 L232 189 L244 238 L200 212 L156 238 L168 189 L130 156 L180 152 Z" fill="#FFD54F" />
  </g>
  <g id="layer-matn" data-label="G‘olib yozuvlari">
    <text x="200" y="280" text-anchor="middle" fill="#FFFFFF" font-family="Outfit, sans-serif" font-size="26" font-weight="800">${safeName}</text>
    <text x="200" y="310" text-anchor="middle" fill="#FFE082" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">${winnerScore} BALL · 1-O‘RIN</text>
  </g>
</svg>`;
  }

  if (template === "code") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <g id="layer-fon" data-label="Orqa fon">
    <rect width="400" height="400" rx="32" fill="#18083A" />
    <rect x="28" y="28" width="344" height="344" rx="24" fill="#321072" stroke="#7C3AED" stroke-width="3" />
  </g>
  <g id="layer-geometriya" data-label="Kahoot shakllari">
    <polygon points="88,78 106,108 70,108" fill="#E21B3C" />
    <polygon points="312,74 328,90 312,106 296,90" fill="#1368CE" />
    <circle cx="88" cy="312" r="14" fill="#D89E00" />
    <rect x="298" y="298" width="26" height="26" rx="4" fill="#26890C" />
  </g>
  <g id="layer-belgi" data-label="Kod nishoni">
    <circle cx="200" cy="155" r="56" fill="#46178F" stroke="#FBBF24" stroke-width="6" />
    <text x="200" y="168" text-anchor="middle" fill="#FBBF24" font-family="monospace" font-size="38" font-weight="800">&lt;/&gt;</text>
  </g>
  <g id="layer-matn" data-label="G‘olib yozuvlari">
    <text x="200" y="255" text-anchor="middle" fill="#FFFFFF" font-family="Outfit, sans-serif" font-size="26" font-weight="800">${safeName}</text>
    <text x="200" y="290" text-anchor="middle" fill="#A7F3D0" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">DASTURLASH CHEMPIONI · ${winnerScore}</text>
  </g>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <g id="layer-fon" data-label="Sahna foni">
    <rect width="400" height="400" rx="32" fill="#3B108C" />
    <circle cx="200" cy="175" r="128" fill="#5B21B6" opacity="0.65" />
  </g>
  <g id="layer-nurlar" data-label="G‘alaba lentalari">
    <path d="M120 235 L85 335 L140 315 L165 355 L180 245 Z" fill="#E21B3C" />
    <path d="M280 235 L315 335 L260 315 L235 355 L220 245 Z" fill="#1368CE" />
  </g>
  <g id="layer-kubok" data-label="Oltin kubok">
    <path d="M135 90 H265 V155 C265 198 236 228 200 232 C164 228 135 198 135 155 Z" fill="#FBBF24" />
    <rect x="184" y="230" width="32" height="32" fill="#F59E0B" />
    <rect x="155" y="260" width="90" height="18" rx="6" fill="#FDE68A" />
  </g>
  <g id="layer-matn" data-label="Matn qatlami">
    <text x="200" y="318" text-anchor="middle" fill="#FFFFFF" font-family="Outfit, sans-serif" font-size="26" font-weight="800">${safeName}</text>
    <text x="200" y="348" text-anchor="middle" fill="#FDE68A" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">ZAKOQUIZ G‘OLIBI · ${winnerScore} BALL</text>
  </g>
</svg>`;
}

export const SvgBadgeStudioModal: React.FC<SvgBadgeStudioModalProps> = ({
  isOpen,
  initialWinnerName = "G‘olib",
  initialWinnerScore = 4850,
  onClose,
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string>(() =>
    DOMPurify.sanitize(
      createTemplateSvg("trophy", initialWinnerName, initialWinnerScore),
      { USE_PROFILES: { svg: true } }
    )
  );
  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [accentColor, setAccentColor] = useState("#FBBF24");

  useEffect(() => {
    if (isOpen) {
      setSvgMarkup(
        DOMPurify.sanitize(
          createTemplateSvg("trophy", initialWinnerName, initialWinnerScore),
          { USE_PROFILES: { svg: true } }
        )
      );
      setAiError(null);
    }
  }, [isOpen, initialWinnerName, initialWinnerScore]);

  const sanitizedSvg = useMemo(
    () => DOMPurify.sanitize(svgMarkup, { USE_PROFILES: { svg: true } }),
    [svgMarkup]
  );

  const { layers, texts } = useMemo(() => {
    if (typeof window === "undefined") return { layers: [], texts: [] };
    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitizedSvg, "image/svg+xml");
    const rootSvg = doc.querySelector("svg");
    if (!rootSvg) return { layers: [], texts: [] };

    const gNodes = Array.from(rootSvg.children).filter(
      (el) => el.tagName.toLowerCase() === "g"
    );

    const parsedLayers: LayerInfo[] = gNodes.map((g, idx) => ({
      index: idx,
      id: g.getAttribute("id") || `qatlam-${idx + 1}`,
      label: g.getAttribute("data-label") || g.getAttribute("id") || `Qatlam ${idx + 1}`,
      visible: g.getAttribute("display") !== "none",
    }));

    const textNodes = Array.from(rootSvg.querySelectorAll("text"));
    const parsedTexts: TextItemInfo[] = textNodes.map((t, idx) => ({
      index: idx,
      content: t.textContent ?? "",
    }));

    return { layers: parsedLayers, texts: parsedTexts };
  }, [sanitizedSvg]);

  if (!isOpen) return null;

  const updateSvgDom = (mutator: (rootSvg: SVGSVGElement) => void) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitizedSvg, "image/svg+xml");
    const rootSvg = doc.querySelector("svg");
    if (!rootSvg) return;
    mutator(rootSvg);
    const serializer = new XMLSerializer();
    const nextRaw = serializer.serializeToString(rootSvg);
    setSvgMarkup(DOMPurify.sanitize(nextRaw, { USE_PROFILES: { svg: true } }));
  };

  const toggleLayerVisibility = (layerIndex: number) => {
    updateSvgDom((rootSvg) => {
      const gNodes = Array.from(rootSvg.children).filter(
        (el) => el.tagName.toLowerCase() === "g"
      );
      const target = gNodes[layerIndex];
      if (!target) return;
      if (target.getAttribute("display") === "none") {
        target.removeAttribute("display");
      } else {
        target.setAttribute("display", "none");
      }
    });
  };

  const moveLayer = (layerIndex: number, direction: -1 | 1) => {
    updateSvgDom((rootSvg) => {
      const gNodes = Array.from(rootSvg.children).filter(
        (el) => el.tagName.toLowerCase() === "g"
      );
      const targetIndex = layerIndex + direction;
      if (targetIndex < 0 || targetIndex >= gNodes.length) return;
      const current = gNodes[layerIndex];
      const sibling = gNodes[targetIndex];
      if (direction === -1) {
        rootSvg.insertBefore(current, sibling);
      } else {
        rootSvg.insertBefore(sibling, current);
      }
    });
  };

  const updateTextContent = (textIdx: number, newVal: string) => {
    updateSvgDom((rootSvg) => {
      const textNodes = Array.from(rootSvg.querySelectorAll("text"));
      if (textNodes[textIdx]) {
        textNodes[textIdx].textContent = newVal;
      }
    });
  };

  const applyAccentRestyle = (newHex: string) => {
    setAccentColor(newHex);
    updateSvgDom((rootSvg) => {
      const els = rootSvg.querySelectorAll("path, circle, rect, polygon");
      els.forEach((el) => {
        const fill = el.getAttribute("fill");
        const stroke = el.getAttribute("stroke");
        if (fill && ["#FBBF24", "#FFD54F", "#F59E0B", accentColor].includes(fill.toUpperCase())) {
          el.setAttribute("fill", newHex);
        }
        if (stroke && ["#FBBF24", "#FFD54F", "#F59E0B", accentColor].includes(stroke.toUpperCase())) {
          el.setAttribute("stroke", newHex);
        }
      });
    });
  };

  const handleGenerateAiSvg = async () => {
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    setAiError(null);
    try {
      const resp = await fetch("/api/svg/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || "SVG yaratishda xatolik yuz berdi.");
        return;
      }
      if (data.svg) {
        setSvgMarkup(DOMPurify.sanitize(data.svg, { USE_PROFILES: { svg: true } }));
      }
    } catch {
      setAiError("Server bilan bog‘lanishda xatolik yuz berdi.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([sanitizedSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zakoquiz-nishon.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white text-[#1E1633] rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-xl font-extrabold">
              Qatlamli SVG Nishon Studiyasi
            </h2>
            <p className="text-xs text-slate-500">
              Qatlamlarni boshqaring, matnlarni tahrirlang va .svg sifatida yuklab oling
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          {/* Left Preview & Template Switcher */}
          <div className="md:col-span-5 flex flex-col items-center space-y-4">
            <div
              className="w-full aspect-square max-w-[300px] rounded-2xl bg-slate-100 border border-slate-200 p-3 flex items-center justify-center shadow-inner [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
            />

            <div className="w-full space-y-2">
              <span className="text-xs font-bold text-slate-600">Tayyor shablonlar:</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "trophy", label: "Kubok" },
                  { id: "shield", label: "Gerb" },
                  { id: "code", label: "Kod" },
                ].map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      setSvgMarkup(
                        DOMPurify.sanitize(
                          createTemplateSvg(
                            tpl.id as "trophy" | "shield" | "code",
                            initialWinnerName,
                            initialWinnerScore
                          ),
                          { USE_PROFILES: { svg: true } }
                        )
                      )
                    }
                    className="py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-purple-50 hover:border-purple-300 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadSvg}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 min-h-[44px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] text-white font-bold text-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>.SVG yuklab olish</span>
            </button>
          </div>

          {/* Right Layer Controls, Text Live Edit & AI Generator */}
          <div className="md:col-span-7 space-y-5 max-h-[520px] overflow-y-auto pr-1">
            {/* Layers (<g>) */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-600">SVG Qatlamlari (&lt;g&gt;)</h3>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {layers.map((layer) => (
                  <div
                    key={`${layer.id}-${layer.index}`}
                    className="flex items-center justify-between px-3 py-2 text-sm"
                  >
                    <span className={`font-semibold ${layer.visible ? "text-slate-900" : "text-slate-400 line-through"}`}>
                      {layer.label}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, -1)}
                        disabled={layer.index === 0}
                        aria-label="Yuqoriga"
                        className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, 1)}
                        disabled={layer.index === layers.length - 1}
                        aria-label="Pastga"
                        className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleLayerVisibility(layer.index)}
                        aria-label="Ko‘rsatish yoki yashirish"
                        className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        {layer.visible ? (
                          <Eye className="w-4 h-4 text-purple-700" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live <text> Editing */}
            {texts.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <Type className="w-3.5 h-3.5" />
                  <span>Matnlarni jonli tahrirlash</span>
                </div>
                <div className="space-y-2">
                  {texts.map((t) => (
                    <input
                      key={t.index}
                      type="text"
                      value={t.content}
                      onChange={(e) => updateTextContent(t.index, e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-purple-600"
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Color Restyling */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <Palette className="w-3.5 h-3.5" />
                <span>Asosiy urg‘u rangini almashtirish</span>
              </div>
              <div className="flex items-center gap-2">
                {["#FBBF24", "#38BDF8", "#34D399", "#FB7185", "#FFFFFF"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => applyAccentRestyle(hex)}
                    aria-label={`Rang ${hex}`}
                    className={`w-8 h-8 rounded-lg border cursor-pointer ${
                      accentColor === hex ? "ring-2 ring-purple-700 border-white" : "border-slate-300"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Optional Nano Banana 3 Generator */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-600">
                AI bilan maxsus qatlamli SVG yaratish (Nano Banana 3)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Masalan: Oltin tojli dasturchi kubogi"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-purple-600"
                />
                <button
                  type="button"
                  disabled={isGenerating || !aiPrompt.trim()}
                  onClick={handleGenerateAiSvg}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#46178F] hover:bg-[#5B21B6] disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isGenerating ? "Yaratilmoqda..." : "AI Yaratish"}</span>
                </button>
              </div>
              {aiError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {aiError}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
