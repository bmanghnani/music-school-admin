import "server-only";
import { query } from "./db";

export type Opt = { id: number; name: string };
export const activeTeachers = () => query<Opt>("SELECT id, name FROM teachers WHERE active=1 ORDER BY name");
export const activeStudents = () => query<Opt>("SELECT id, name FROM students WHERE active=1 ORDER BY name");
export const activeInstruments = () => query<Opt>("SELECT id, name FROM instruments WHERE active=1 ORDER BY name");
