// Respuesta del agente al canal: mensajes + opciones sugeridas (botones).
export class Respuesta {
  mensajes: string[] = [];
  opciones: string[] = [];

  decir(...textos: string[]): this {
    this.mensajes.push(...textos);
    return this;
  }

  ofrecer(...opciones: string[]): this {
    this.opciones = opciones;
    return this;
  }
}
