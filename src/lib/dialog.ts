/** Queue behind `DialogHost`, so any code can raise a themed dialog. */

type Confirm = { label: string; destructive?: boolean; onPress: () => void };

export type DialogRequest = {
  id: number;
  title: string;
  message?: string;
  /** Present for questions; a plain notice only gets an OK button. */
  confirm?: Confirm;
};

let queue: readonly DialogRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function set(next: readonly DialogRequest[]) {
  queue = next;
  listeners.forEach((notify) => notify());
}

export function subscribeDialogs(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function currentDialog(): DialogRequest | null {
  return queue[0] ?? null;
}

export function dismissDialog(id: number) {
  set(queue.filter((d) => d.id !== id));
}

export function showAlert(title: string, message?: string) {
  set([...queue, { id: nextId++, title, message }]);
}

export function showConfirm(title: string, message: string, confirm: Confirm) {
  set([...queue, { id: nextId++, title, message, confirm }]);
}
