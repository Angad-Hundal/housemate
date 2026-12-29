export function nextRotationMember(
  rotation: string[],
  afterId: string | null,
  activeIds: string[],
  awayIds?: string[],
): string | null;
export function nextDueDate(dueOn: string, everyDays: number | null, now?: Date): string | null;
