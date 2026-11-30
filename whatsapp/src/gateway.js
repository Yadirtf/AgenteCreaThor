// Cliente del chat del gateway: el mismo asistente (LLM + motor de reglas) que la web.

export class Gateway {
  constructor(url, { timeoutMs = 45000, fetchFn = fetch } = {}) {
    this.url = url;
    this.timeoutMs = timeoutMs;
    this.fetch = fetchFn;
  }

  async conversar({ sesionId, texto, telefono }) {
    const r = await this.fetch(`${this.url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sesion_id: sesionId, texto, canal: "whatsapp", telefono }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (r.status === 429) return { sesion_id: sesionId, mensajes: ["Dame un momentico y seguimos 🙏"], opciones: [] };
    if (!r.ok) throw new Error(`gateway respondió ${r.status}`);
    return r.json();
  }
}
