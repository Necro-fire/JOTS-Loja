import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
let ready;
export default function Scan({ onCode, close }) {
  const ref = useRef(),
    [err, setErr] = useState(""),
    [code, set] = useState("");
  useEffect(() => {
    let done = false,
      stream,
      timer;
    const stop = () => {
      done = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    async function run() {
      try {
        const video = ref.current,
          cv = document.createElement("canvas"),
          ctx = cv.getContext("2d", { willReadFrequently: true });
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
          },
        });
        if (done) return stop();
        video.srcObject = stream;
        await video.play();
        ready ??= prepareZXingModule({
          overrides: {
            locateFile: () =>
              new URL("./zxing_reader.wasm", document.baseURI).href,
          },
          fireImmediately: true,
        });
        await ready;
        while (!done) {
          if (video.videoWidth) {
            cv.width = video.videoWidth;
            cv.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            const [hit] = await readBarcodes(
              ctx.getImageData(0, 0, cv.width, cv.height),
              {
                formats: ["Code128", "EAN13", "EAN8", "UPCA", "Code39"],
                tryHarder: true,
                tryRotate: true,
              },
            );
            if (hit?.text && !done) {
              stop();
              onCode(hit.text);
              return;
            }
          }
          await new Promise((r) => {
            timer = setTimeout(r, 180);
          });
        }
      } catch {
        if (!done)
          setErr(
            "Câmera indisponível. Confira a permissão ou digite a etiqueta.",
          );
        stop();
      }
    }
    run();
    return stop;
  }, []);
  return (
    <div className="shade">
      <article role="dialog">
        <div className="line">
          <h2>Ler etiqueta</h2>
          <button aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {err ? (
          <p>{err}</p>
        ) : (
          <div className="camera">
            <video ref={ref} muted playsInline />
          </div>
        )}
        <p>Aproxime o código de barras ou digite o número.</p>
        <form
          className="line"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) onCode(code.trim());
          }}
        >
          <input
            autoComplete="off"
            value={code}
            placeholder="Código de barras"
            onChange={(e) => set(e.target.value)}
          />
          <button className="go">Usar</button>
        </form>
      </article>
    </div>
  );
}
