import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskModal from '../components/TaskModal';
import { Task } from '../types';

const mockTask: Task = {
  id: 1,
  title: 'Test task title',
  description: 'Test task description',
  status: 'todo',
  position: 0,
  created_by: 1,
  creator_username: 'alice',
  created_at: '2024-01-15T10:00:00.000Z',
  updated_at: '2024-01-15T10:05:00.000Z',
};

function renderModal(
  props: Partial<React.ComponentProps<typeof TaskModal>> = {},
) {
  const defaults = {
    mode: 'create' as const,
    onClose: vi.fn(),
    onSave: vi.fn().mockResolvedValue(undefined),
  };
  return render(<TaskModal {...defaults} {...props} />);
}

describe('TaskModal', () => {
  describe('create mode', () => {
    it('renders empty form', () => {
      renderModal();
      expect(screen.getByLabelText(/title/i)).toHaveValue('');
      expect(screen.getByLabelText(/description/i)).toHaveValue('');
      expect(screen.getByRole('button', { name: /create task/i })).toBeInTheDocument();
    });

    it('shows error when submitting without title', async () => {
      const user = userEvent.setup();
      renderModal();

      await user.click(screen.getByRole('button', { name: /create task/i }));

      await waitFor(() => {
        expect(screen.getByText(/title is required/i)).toBeInTheDocument();
      });
    });

    it('calls onSave with valid data', async () => {
      const onSave = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();
      renderModal({ onSave });

      await user.type(screen.getByLabelText(/title/i), 'New task title');
      await user.type(screen.getByLabelText(/description/i), 'New task description');
      await user.click(screen.getByRole('button', { name: /create task/i }));

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith({
          title: 'New task title',
          description: 'New task description',
        });
      });
    });
  });

  describe('edit mode', () => {
    it('pre-fills fields with existing task data', () => {
      renderModal({ mode: 'edit', task: mockTask });

      expect(screen.getByLabelText(/title/i)).toHaveValue('Test task title');
      expect(screen.getByLabelText(/description/i)).toHaveValue('Test task description');
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });
  });

  describe('view mode', () => {
    it('renders task details in read-only mode', () => {
      renderModal({ mode: 'view', task: mockTask });

      expect(screen.getByText('Test task title')).toBeInTheDocument();
      expect(screen.getByText('Test task description')).toBeInTheDocument();
      expect(screen.getByText('alice')).toBeInTheDocument();
    });

    it('does not show a form in view mode', () => {
      renderModal({ mode: 'view', task: mockTask });

      expect(screen.queryByRole('textbox', { name: /title/i })).not.toBeInTheDocument();
    });

    it('shows edit button that switches to edit mode', async () => {
      const user = userEvent.setup();
      renderModal({ mode: 'view', task: mockTask });

      await user.click(screen.getByRole('button', { name: /edit/i }));

      expect(screen.getByLabelText(/title/i)).toBeInTheDocument();
    });
  });

  describe('close behavior', () => {
    it('calls onClose when close button is clicked', async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      renderModal({ onClose });

      await user.click(screen.getByRole('button', { name: /close/i }));

      expect(onClose).toHaveBeenCalled();
    });

    it('calls onClose on backdrop click', async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      renderModal({ onClose });

      await user.click(document.querySelector('.modal-overlay')!);

      expect(onClose).toHaveBeenCalled();
    });
  });
});
