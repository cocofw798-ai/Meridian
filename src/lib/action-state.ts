/** The shape every Server Action returns to its form. */
export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Echo of submitted values so forms keep their input after an error. */
  values?: Record<string, string>;
  /** Extra data for the UI (for example a freshly created invitation link). */
  data?: Record<string, string>;
};

export const idleState: ActionState = { status: "idle" };

export function errorState(message: string, extra: Partial<ActionState> = {}): ActionState {
  return { status: "error", message, ...extra };
}

export function formValues(formData: FormData, keys: string[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) {
    const v = formData.get(key);
    if (typeof v === "string") values[key] = v;
  }
  return values;
}
