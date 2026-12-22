export type TaskPriority = 'low' | 'medium' | 'high';

export interface FocusTask {
  id: string;
  title: string;
  tagId: string;
  estimatedSessions: number;
  completedSessions: number;
  completed: boolean;
  priority: TaskPriority;
  createdAt: string;
  completedAt: string | null;
}
