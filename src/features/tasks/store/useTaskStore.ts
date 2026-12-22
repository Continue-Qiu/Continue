import { create } from 'zustand';
import type { FocusTask, TaskPriority } from '@/domain/models/task';
import {
  createStarterTasks,
  readStorage,
  writeStorage,
} from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';
import { createId } from '@/shared/utils/time';

interface TaskState {
  tasks: FocusTask[];
  addTask: (input: {
    title: string;
    tagId: string;
    estimatedSessions: number;
    priority?: TaskPriority;
  }) => FocusTask;
  toggleComplete: (id: string) => void;
  deleteTask: (id: string) => void;
  incrementCompletedSession: (id: string) => void;
  clearCompleted: () => void;
  replaceTasks: (tasks: FocusTask[]) => void;
}

function loadInitialTasks(): FocusTask[] {
  const stored = readStorage<FocusTask[] | null>(STORAGE_KEYS.tasks, null);
  if (Array.isArray(stored)) return stored;
  return createStarterTasks();
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: loadInitialTasks(),
  addTask: ({ title, tagId, estimatedSessions, priority = 'medium' }) => {
    const newTask: FocusTask = {
      id: createId('task'),
      title: title.trim(),
      tagId,
      estimatedSessions: Math.max(1, Math.min(12, estimatedSessions)),
      completedSessions: 0,
      completed: false,
      priority,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    const next = [newTask, ...get().tasks];
    set({ tasks: next });
    writeStorage(STORAGE_KEYS.tasks, next);
    return newTask;
  },
  toggleComplete: (id) => {
    const next = get().tasks.map((task) => {
      if (task.id !== id) return task;
      const completed = !task.completed;
      return {
        ...task,
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      };
    });
    set({ tasks: next });
    writeStorage(STORAGE_KEYS.tasks, next);
  },
  deleteTask: (id) => {
    const next = get().tasks.filter((task) => task.id !== id);
    set({ tasks: next });
    writeStorage(STORAGE_KEYS.tasks, next);
  },
  incrementCompletedSession: (id) => {
    const next = get().tasks.map((task) =>
      task.id === id
        ? { ...task, completedSessions: task.completedSessions + 1 }
        : task,
    );
    set({ tasks: next });
    writeStorage(STORAGE_KEYS.tasks, next);
  },
  clearCompleted: () => {
    const next = get().tasks.filter((task) => !task.completed);
    set({ tasks: next });
    writeStorage(STORAGE_KEYS.tasks, next);
  },
  replaceTasks: (tasks) => {
    set({ tasks });
    writeStorage(STORAGE_KEYS.tasks, tasks);
  },
}));
