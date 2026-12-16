export type Formato = "Redondo" | "Oval" | "Quadrado" | "Retangular" | "Gatinho";
export interface Amostra { ref: string; formato: Formato; vetor: number[]; revisado: true }
export interface Base { versao: string; exemplos: Amostra[] }
export const versao: string;
export const classes: Formato[];
export function descrever(rgba: Uint8ClampedArray): number[];
export function daFoto(img: HTMLImageElement): number[];
export function treinar(amostras: Amostra[]): Base;
export function sugerir(base: Base, ref: string, vetor: number[]): { sugestao: Formato | null; motivo: string };
