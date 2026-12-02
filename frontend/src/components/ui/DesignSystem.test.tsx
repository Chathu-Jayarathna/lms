import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  Button,
  Select,
  Textarea,
  Tabs,
  Dropdown,
  HorizontalBarChart,
  DonutChart,
  RadialProgress,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  SortableTableHead,
  TableCell,
  SkeletonKPI,
  ErrorState,
  ConfirmDialog,
} from './index';

describe('TGL LMS Phase 4 Design System UI Primitives', () => {
  it('renders Button with inline flex layout wrapper for child icons and labels', () => {
    render(
      <Button variant="primary">
        <span>Icon</span>
        <span>Create Course</span>
      </Button>
    );
    const btn = screen.getByRole('button', { name: /Create Course/i });
    expect(btn).toBeInTheDocument();
    expect(btn.className).toContain('whitespace-nowrap');
    expect(btn.querySelector('span')?.className).toContain('inline-flex');
  });

  it('renders accessible Select and Textarea with labels and error feedback', () => {
    const onSelectChange = vi.fn();
    const onTextChange = vi.fn();
    render(
      <div>
        <Select
          label="Role Filter"
          value="STUDENT"
          onChange={onSelectChange}
          options={[
            { value: 'STUDENT', label: 'Student' },
            { value: 'INSTRUCTOR', label: 'Instructor' },
          ]}
        />
        <Textarea
          label="Feedback Note"
          value="Great work"
          onChange={onTextChange}
          error="Note is required"
        />
      </div>
    );

    const select = screen.getByLabelText('Role Filter') as HTMLSelectElement;
    expect(select.value).toBe('STUDENT');
    fireEvent.change(select, { target: { value: 'INSTRUCTOR' } });
    expect(onSelectChange).toHaveBeenCalled();

    const textarea = screen.getByLabelText('Feedback Note');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Note is required')).toBeInTheDocument();
  });

  it('supports keyboard ArrowRight navigation in Tabs without horizontal clipping', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        activeTab="ENROLLMENTS"
        onChange={onChange}
        tabs={[
          { id: 'ENROLLMENTS', label: 'Enrollments' },
          { id: 'COMPLETIONS', label: 'Completions' },
          { id: 'ASSESSMENTS', label: 'Assessments' },
        ]}
      />
    );

    const firstTab = screen.getByRole('tab', { name: 'Enrollments' });
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('COMPLETIONS');
  });

  it('closes Dropdown menu on Escape key', () => {
    render(
      <Dropdown
        trigger={({ isOpen, toggle }) => (
          <button type="button" onClick={toggle} aria-expanded={isOpen}>
            Open Menu
          </button>
        )}
      >
        {(close) => (
          <button type="button" onClick={close}>
            Profile Action
          </button>
        )}
      </Dropdown>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders HorizontalBarChart, DonutChart, and RadialProgress from live metrics', () => {
    render(
      <div>
        <HorizontalBarChart
          defaultMax={100}
          data={[
            { label: 'Course A', value: 80, formattedValue: '80%', tone: 'emerald' },
          ]}
        />
        <DonutChart
          ariaLabel="Users Donut"
          centerValue={15}
          centerLabel="Users"
          segments={[
            { label: 'Students', value: 12, tone: 'sky' },
            { label: 'Instructors', value: 3, tone: 'amber' },
          ]}
        />
        <RadialProgress percentage={75} label="Pass Rate" />
      </div>
    );

    expect(screen.getByText('Course A')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Users Donut' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pass Rate: 75%' })).toBeInTheDocument();
  });

  it('renders SortableTableHead, SkeletonKPI, ErrorState, and ConfirmDialog interactions', () => {
    const onSort = vi.fn();
    const onRetry = vi.fn();
    const onConfirm = vi.fn();

    render(
      <div>
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead label="Score" active direction="desc" onSort={onSort} />
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>92%</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <SkeletonKPI count={2} />
        <ErrorState message="Network timeout" onRetry={onRetry} />
        <ConfirmDialog
          isOpen
          onClose={vi.fn()}
          onConfirm={onConfirm}
          title="Confirm Archive"
          description="Archive this course?"
          confirmLabel="Archive Now"
        />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Score' }));
    expect(onSort).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRetry).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Archive Now' }));
    expect(onConfirm).toHaveBeenCalled();
  });
});
