import { resetDemoStudents } from './squad_fixtures';

/** Each run starts with fresh demo students, so a spent Re-Roll token cannot leak across runs. */
export default function globalSetup(): void {
  resetDemoStudents();
}
