export type Fuente = { nota: string; seccion: string; via: string | null; puntuacion: number };

export type Respuesta = {
  pregunta: string;
  respuesta: string;
  fuentes: Fuente[];
  citas_invalidas: string[];
  audio: string | null; // mp3 en base64
};

export type Salud = { notas: number; fragmentos: number; ia: boolean; voz: boolean };

export type Grafo = {
  nodos: { id: string; enlaces: number }[];
  aristas: { a: string; b: string }[];
};

async function json<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const cuerpo = await r.json().catch(() => ({}));
    throw new Error(cuerpo.detail ?? `Error ${r.status}`);
  }
  return r.json() as Promise<T>;
}

export const api = {
  salud: () => fetch("/api/salud").then((r) => json<Salud>(r)),
  grafo: () => fetch("/api/grafo").then((r) => json<Grafo>(r)),
  preguntar: (texto: string) =>
    fetch("/api/preguntar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    }).then((r) => json<Respuesta>(r)),
  voz: (audio: Blob) => {
    const datos = new FormData();
    datos.append("audio", audio, "pregunta.webm");
    return fetch("/api/voz", { method: "POST", body: datos }).then((r) => json<Respuesta>(r));
  },
};
