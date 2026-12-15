import { useEffect, useRef, useState } from "react";
import { api, type Grafo, type Respuesta, type Salud } from "./api";
import { Red } from "./Red";

type Estado = "listo" | "escuchando" | "pensando";

/** Convierte las citas [[Nota]] de la respuesta en placas de identificación. */
function ConCitas({ texto }: { texto: string }) {
  const partes = texto.split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="respuesta">
      {partes.map((p, i) =>
        p.startsWith("[[") ? (
          <span key={i} className="placa">{p.slice(2, -2).split(/[|#]/)[0]}</span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

function Piloto({ encendido, aviso, children }: { encendido: boolean; aviso?: boolean; children: React.ReactNode }) {
  return (
    <span className="piloto">
      <i className={encendido ? "led on" : aviso ? "led aviso" : "led"} aria-hidden="true" />
      {children}
    </span>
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

  const vozDisponible = salud === null || salud.voz;

  // La barra espaciadora hace de pulsador cuando no se está escribiendo
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      const destino = ev.target as HTMLElement;
      if (ev.code !== "Space" || ev.repeat || ["INPUT", "TEXTAREA", "BUTTON"].includes(destino.tagName)) return;
      if (estado === "pensando" || !vozDisponible) return;
      ev.preventDefault();
      void pulsarMicro();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  const enviarTexto = (ev: React.FormEvent) => {
    ev.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto("");
    void ejecutar(() => api.preguntar(t));
  };

  const ultima = historial[0];
  const etiquetaBoton =
    estado === "escuchando" ? "Escuchando · pulsa para terminar" : estado === "pensando" ? "Buscando en las notas…" : "Pulsa y pregunta";

  return (
    <div className="pagina">
      <header className="cabecera">
        <div className="titulo">
          <span className="sello" aria-hidden="true" />
          <h1>Asistente de mantenimiento</h1>
        </div>
        <div className="pilotos" aria-live="polite">
          {salud ? (
            <>
              <Piloto encendido>{salud.notas} notas indexadas</Piloto>
              <Piloto encendido={salud.ia} aviso={!salud.ia}>{salud.ia ? "Claude" : "sin Claude"}</Piloto>
              <Piloto encendido={salud.voz} aviso={!salud.voz}>{salud.voz ? "voz activa" : "sin voz (falta ElevenLabs)"}</Piloto>
            </>
          ) : (
            <Piloto encendido={false}>Conectando…</Piloto>
          )}
        </div>
      </header>

      <main>
        <section className="conversacion">
          <div className="mando">
            <div className={`bisel ${estado}`}>
              <button
                className={`pulsador ${estado}`}
                onClick={pulsarMicro}
                disabled={estado === "pensando" || !vozDisponible}
                aria-label={etiquetaBoton}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="icono">
                  <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" />
                </svg>
              </button>
            </div>
            <div className="mando-texto">
              <p className="etiqueta-micro">{etiquetaBoton}</p>
              <p className="ayuda">
                {vozDisponible ? <><span className="atajo">Atajo: <kbd>Espacio</kbd>. </span>La respuesta se lee en voz alta.</> : "Sin voz configurada: escribe la pregunta."}
              </p>
            </div>
          </div>

          <form onSubmit={enviarTexto} className="escribir">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="O escribe: ¿por qué se para el compresor por temperatura?"
              disabled={estado !== "listo"}
              aria-label="Pregunta escrita"
            />
            <button type="submit" disabled={estado !== "listo" || !texto.trim()}>Preguntar</button>
          </form>

          {error && <p className="error" role="alert">{error}</p>}

          {historial.map((r, i) => (
            <article key={historial.length - i} className={i === 0 ? "turno actual" : "turno"}>
              <p className="pregunta">{r.pregunta}</p>
              <ConCitas texto={r.respuesta} />
              {r.fuentes.length > 0 && (
                <ul className="fuentes">
                  {r.fuentes.map((f) => (
                    <li key={`${f.nota}|${f.seccion}`} className={f.via ? "via" : "directa"}>
                      <span className="nota">{f.nota}</span>
                      {f.seccion && f.seccion !== f.nota && <span className="seccion"> › {f.seccion}</span>}
                      {f.via && <span className="enlace"> · enlazada desde {f.via}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>

        <aside className="sinoptico">
          <div className="sinoptico-cab">
            <h2>Red de notas</h2>
            <span className="mono">{grafo ? `${grafo.nodos.length} nodos · ${grafo.aristas.length} enlaces` : ""}</span>
          </div>
          <Red grafo={grafo} fuentes={ultima?.fuentes ?? []} />
          <p className="leyenda">
            <span><i className="punto directo" /> encontrada en la búsqueda</span>
            <span><i className="punto enlace" /> encontrada siguiendo un enlace</span>
          </p>
        </aside>
      </main>
    </div>
  );
}
