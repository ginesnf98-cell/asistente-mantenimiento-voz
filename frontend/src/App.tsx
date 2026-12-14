import { useEffect, useRef, useState } from "react";
import { api, type Grafo, type Respuesta, type Salud } from "./api";
import { Red } from "./Red";

type Estado = "listo" | "escuchando" | "pensando";

/** Convierte las citas [[Nota]] de la respuesta en etiquetas visibles. */
function ConCitas({ texto }: { texto: string }) {
  const partes = texto.split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="respuesta">
      {partes.map((p, i) =>
        p.startsWith("[[") ? (
          <span key={i} className="cita">{p.slice(2, -2).split(/[|#]/)[0]}</span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

export default function App() {
  const [salud, setSalud] = useState<Salud | null>(null);
  const [grafo, setGrafo] = useState<Grafo | null>(null);
  const [historial, setHistorial] = useState<Respuesta[]>([]);
  const [estado, setEstado] = useState<Estado>("listo");
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const grabador = useRef<MediaRecorder | null>(null);
  const trozos = useRef<Blob[]>([]);

  useEffect(() => {
    api.salud().then(setSalud).catch((e) => setError(e.message));
    api.grafo().then(setGrafo).catch(() => undefined);
  }, []);

  const recibir = (r: Respuesta) => {
    setHistorial((h) => [r, ...h]);
    if (r.audio) void new Audio(`data:audio/mpeg;base64,${r.audio}`).play();
  };

  const ejecutar = async (accion: () => Promise<Respuesta>) => {
    setEstado("pensando");
    setError(null);
    try {
      recibir(await accion());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEstado("listo");
    }
  };

  const pulsarMicro = async () => {
    if (estado === "escuchando") {
      grabador.current?.stop();
      return;
    }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(flujo);
      trozos.current = [];
      mr.ondataavailable = (ev) => trozos.current.push(ev.data);
      mr.onstop = () => {
        flujo.getTracks().forEach((t) => t.stop());
        const audio = new Blob(trozos.current, { type: mr.mimeType || "audio/webm" });
        void ejecutar(() => api.voz(audio));
      };
      grabador.current = mr;
      mr.start();
      setEstado("escuchando");
    } catch {
      setError("No hay acceso al micrófono. Puedes escribir la pregunta.");
    }
  };

  const enviarTexto = (ev: React.FormEvent) => {
    ev.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto("");
    void ejecutar(() => api.preguntar(t));
  };

  const ultima = historial[0];
  const etiquetaBoton =
    estado === "escuchando" ? "Pulsa para terminar" : estado === "pensando" ? "Buscando en las notas…" : "Pulsa y pregunta";

  return (
    <div className="pagina">
      <header>
        <h1>Asistente de mantenimiento</h1>
        <p className="estado">
          {salud
            ? `${salud.notas} notas indexadas · ${salud.voz ? "voz activa" : "sin voz (falta la clave de ElevenLabs)"}`
            : "Conectando…"}
        </p>
      </header>

      <main>
        <section className="conversacion">
          <button
            className={`micro ${estado}`}
            onClick={pulsarMicro}
            disabled={estado === "pensando" || (salud !== null && !salud.voz)}
            aria-label={etiquetaBoton}
          >
            <span className="onda" />
          </button>
          <p className="etiqueta-micro">{etiquetaBoton}</p>

          <form onSubmit={enviarTexto} className="escribir">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="O escribe: ¿por qué se para el compresor por temperatura?"
              disabled={estado !== "listo"}
            />
            <button type="submit" disabled={estado !== "listo" || !texto.trim()}>Preguntar</button>
          </form>

          {error && <p className="error">{error}</p>}

          {historial.map((r, i) => (
            <article key={historial.length - i} className={i === 0 ? "turno actual" : "turno"}>
              <p className="pregunta">{r.pregunta}</p>
              <ConCitas texto={r.respuesta} />
              {r.fuentes.length > 0 && (
                <ul className="fuentes">
                  {r.fuentes.map((f) => (
                    <li key={`${f.nota}|${f.seccion}`}>
                      {f.nota}
                      {f.seccion && f.seccion !== f.nota ? ` › ${f.seccion}` : ""}
                      {f.via && <em> · enlazada desde {f.via}</em>}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>

        <aside>
          <h2>Tus notas</h2>
          <Red grafo={grafo} fuentes={ultima?.fuentes ?? []} />
          <p className="leyenda">
            <span className="punto directo" /> encontrada en la búsqueda
            <span className="punto enlace" /> encontrada siguiendo un enlace
          </p>
        </aside>
      </main>
    </div>
  );
}
