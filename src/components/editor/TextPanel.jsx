
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  RotateCcw
} from "lucide-react";

function TextPanel({ layer, onUpdateLayer }) {
  if (!layer || layer.type !== "text") return null;

  const fonts = [
    "Arial",
    "Roboto",
    "Poppins",
    "Montserrat",
    "Georgia",
    "Times New Roman",
    "Verdana",
    "Courier New",
    "Impact",
    "Trebuchet MS",
    "Palatino Linotype",
    "Lucida Console",
    "system-ui"
  ];

  const update = (updates) => {
    if (typeof onUpdateLayer === "function") {
      onUpdateLayer(updates);
    }
  };

  const clamp = (value, min, max, fallback) => {
    const number = Number(value);

    if (!Number.isFinite(number)) return fallback;

    return Math.min(max, Math.max(min, number));
  };

  const fontSize = clamp(layer.fontSize, 12, 300, 100);
  const letterSpacing = clamp(layer.letterSpacing, -10, 30, 0);
  const lineSpacing = clamp(layer.lineSpacing, 0.8, 2.5, 1.2);
  const backgroundOpacity = clamp(
    layer.backgroundOpacity,
    0,
    1,
    1
  );
  const backgroundRadius = clamp(
    layer.backgroundRadius,
    0,
    60,
    12
  );
  const outlineWidth = clamp(layer.outlineWidth, 0, 20, 4);
  const shadowBlur = clamp(layer.shadowBlur, 0, 50, 12);
  const shadowOffsetX = clamp(layer.shadowOffsetX, -50, 50, 4);
  const shadowOffsetY = clamp(layer.shadowOffsetY, -50, 50, 4);

  const resetTextStyle = () => {
    update({
      fontFamily: "Arial",
      fontSize: 100,
      letterSpacing: 0,
      lineSpacing: 1.2,
      color: "#ffffff",
      textAlign: "center",
      bold: false,
      italic: false,

      backgroundEnabled: false,
      backgroundColor: "#000000",
      backgroundOpacity: 1,
      backgroundRadius: 12,

      outlineEnabled: false,
      outlineColor: "#000000",
      outlineWidth: 4,

      shadowEnabled: false,
      shadowColor: "#000000",
      shadowBlur: 12,
      shadowOffsetX: 4,
      shadowOffsetY: 4
    });
  };

  return (
    <section className="text-panel">

      {/* PANEL HEADER */}
      <div className="text-panel-header">
        <h3>Text Editor</h3>
        <span>Typography</span>
      </div>

      {/* TEXT CONTENT */}
      <div className="text-control-group">
        <label>Text Content</label>

        <textarea
          value={layer.text ?? ""}
          onChange={(event) =>
            update({ text: event.target.value })
          }
          placeholder="Enter your text..."
          rows={2}
        />
      </div>

      {/* FONT FAMILY */}
      <div className="text-control-group">
        <label>Font Family</label>

        <select
          value={layer.fontFamily || "Arial"}
          onChange={(event) =>
            update({ fontFamily: event.target.value })
          }
        >
          {fonts.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </div>

      {/* FONT SIZE */}
      <div className="text-control-group">
        <div className="text-size-heading">
          <label>Font Size</label>
          <span>{fontSize}px</span>
        </div>

        <input
          type="range"
          min="12"
          max="300"
          step="1"
          value={fontSize}
          onChange={(event) =>
            update({
              fontSize: clamp(event.target.value, 12, 300, 100)
            })
          }
        />
      </div>

      {/* LETTER SPACING */}
      <div className="text-control-group">
        <div className="text-size-heading">
          <label>Letter Spacing</label>
          <span>{letterSpacing}px</span>
        </div>

        <input
          type="range"
          min="-10"
          max="30"
          step="0.5"
          value={letterSpacing}
          onChange={(event) =>
            update({
              letterSpacing: clamp(event.target.value, -10, 30, 0)
            })
          }
        />
      </div>

      {/* LINE SPACING */}
      <div className="text-control-group">
        <div className="text-size-heading">
          <label>Line Spacing</label>
          <span>{lineSpacing.toFixed(2)}x</span>
        </div>

        <input
          type="range"
          min="0.8"
          max="2.5"
          step="0.05"
          value={lineSpacing}
          onChange={(event) =>
            update({
              lineSpacing: clamp(event.target.value, 0.8, 2.5, 1.2)
            })
          }
        />
      </div>

      {/* TEXT COLOR */}
      <div className="text-control-group">
        <label>Text Color</label>

        <div className="text-color-control">
          <input
            type="color"
            value={layer.color || "#ffffff"}
            onChange={(event) =>
              update({ color: event.target.value })
            }
          />

          <span>{layer.color || "#ffffff"}</span>
        </div>
      </div>

      {/* TEXT BACKGROUND */}
      <div className="text-control-group">

        <div className="text-background-heading">
          <label>Text Background</label>

          <input
            type="checkbox"
            checked={!!layer.backgroundEnabled}
            onChange={(event) =>
              update({
                backgroundEnabled: event.target.checked
              })
            }
          />
        </div>

        {layer.backgroundEnabled && (
          <>
            <div className="text-color-control">
              <input
                type="color"
                value={layer.backgroundColor || "#000000"}
                onChange={(event) =>
                  update({
                    backgroundColor: event.target.value
                  })
                }
              />

              <span>{layer.backgroundColor || "#000000"}</span>
            </div>

            <div className="text-size-heading">
              <label>Background Opacity</label>
              <span>{Math.round(backgroundOpacity * 100)}%</span>
            </div>

            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={backgroundOpacity}
              onChange={(event) =>
                update({
                  backgroundOpacity: clamp(event.target.value, 0, 1, 1)
                })
              }
            />

            <div className="text-size-heading">
              <label>Corner Radius</label>
              <span>{backgroundRadius}px</span>
            </div>

            <input
              type="range"
              min="0"
              max="60"
              step="1"
              value={backgroundRadius}
              onChange={(event) =>
                update({
                  backgroundRadius: clamp(event.target.value, 0, 60, 12)
                })
              }
            />
          </>
        )}

      </div>

      {/* TEXT OUTLINE */}
      <div className="text-control-group">

        <div className="text-background-heading">
          <label>Text Outline</label>

          <input
            type="checkbox"
            checked={!!layer.outlineEnabled}
            onChange={(event) =>
              update({
                outlineEnabled: event.target.checked
              })
            }
          />
        </div>

        {layer.outlineEnabled && (
          <>
            <div className="text-color-control">
              <input
                type="color"
                value={layer.outlineColor || "#000000"}
                onChange={(event) =>
                  update({
                    outlineColor: event.target.value
                  })
                }
              />

              <span>{layer.outlineColor || "#000000"}</span>
            </div>

            <div className="text-size-heading">
              <label>Outline Thickness</label>
              <span>{outlineWidth}px</span>
            </div>

            <input
              type="range"
              min="0"
              max="20"
              step="1"
              value={outlineWidth}
              onChange={(event) =>
                update({
                  outlineWidth: clamp(event.target.value, 0, 20, 4)
                })
              }
            />
          </>
        )}

      </div>

      {/* TEXT SHADOW */}
      <div className="text-control-group">

        <div className="text-background-heading">
          <label>Text Shadow</label>

          <input
            type="checkbox"
            checked={!!layer.shadowEnabled}
            onChange={(event) =>
              update({
                shadowEnabled: event.target.checked
              })
            }
          />
        </div>

        {layer.shadowEnabled && (
          <>
            <div className="text-color-control">
              <input
                type="color"
                value={layer.shadowColor || "#000000"}
                onChange={(event) =>
                  update({
                    shadowColor: event.target.value
                  })
                }
              />

              <span>{layer.shadowColor || "#000000"}</span>
            </div>

            <div className="text-size-heading">
              <label>Shadow Blur</label>
              <span>{shadowBlur}px</span>
            </div>

            <input
              type="range"
              min="0"
              max="50"
              step="1"
              value={shadowBlur}
              onChange={(event) =>
                update({
                  shadowBlur: clamp(event.target.value, 0, 50, 12)
                })
              }
            />

            <div className="text-size-heading">
              <label>Horizontal Offset</label>
              <span>{shadowOffsetX}px</span>
            </div>

            <input
              type="range"
              min="-50"
              max="50"
              step="1"
              value={shadowOffsetX}
              onChange={(event) =>
                update({
                  shadowOffsetX: clamp(event.target.value, -50, 50, 4)
                })
              }
            />

            <div className="text-size-heading">
              <label>Vertical Offset</label>
              <span>{shadowOffsetY}px</span>
            </div>

            <input
              type="range"
              min="-50"
              max="50"
              step="1"
              value={shadowOffsetY}
              onChange={(event) =>
                update({
                  shadowOffsetY: clamp(event.target.value, -50, 50, 4)
                })
              }
            />
          </>
        )}

      </div>

      {/* ALIGNMENT */}
      <div className="text-control-group">
        <label>Alignment</label>

        <div className="text-alignment-controls">

          <button
            type="button"
            className={layer.textAlign === "left" ? "active" : ""}
            onClick={() => update({ textAlign: "left" })}
            title="Align left"
          >
            <AlignLeft size={19} />
          </button>

          <button
            type="button"
            className={
              !layer.textAlign || layer.textAlign === "center"
                ? "active"
                : ""
            }
            onClick={() => update({ textAlign: "center" })}
            title="Align center"
          >
            <AlignCenter size={19} />
          </button>

          <button
            type="button"
            className={layer.textAlign === "right" ? "active" : ""}
            onClick={() => update({ textAlign: "right" })}
            title="Align right"
          >
            <AlignRight size={19} />
          </button>

        </div>
      </div>

      {/* BOLD AND ITALIC */}
      <div className="text-control-group">
        <label>Text Style</label>

        <div className="text-style-controls">

          <button
            type="button"
            className={layer.bold ? "active" : ""}
            onClick={() => update({ bold: !layer.bold })}
            title="Bold"
          >
            <Bold size={19} />
          </button>

          <button
            type="button"
            className={layer.italic ? "active" : ""}
            onClick={() => update({ italic: !layer.italic })}
            title="Italic"
          >
            <Italic size={19} />
          </button>

        </div>
      </div>

      {/* RESET TEXT STYLE */}
      <div className="text-control-group">
        <button
          type="button"
          className="text-reset-button"
          onClick={resetTextStyle}
        >
          <RotateCcw size={16} />
          Reset Text Style
        </button>
      </div>

    </section>
  );
}

export default TextPanel;
