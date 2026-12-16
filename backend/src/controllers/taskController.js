import mongoose from 'mongoose';
import Task, { TASK_PRIORITIES } from '../models/Task.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function computeOverview(userId) {
  const now = new Date();
  const [total, pending, completed, overdue, upcoming] = await Promise.all([
    Task.countDocuments({ user: userId }),
    Task.countDocuments({ user: userId, completed: false }),
    Task.countDocuments({ user: userId, completed: true }),
    Task.countDocuments({ user: userId, completed: false, dueDate: { $lt: now } }),
    Task.countDocuments({ user: userId, completed: false, dueDate: { $gte: now } }),
  ]);

  return { total, pending, completed, overdue, upcoming };
}

export async function getOverview(req, res, next) {
  try {
    const overview = await computeOverview(req.user._id);
    return res.status(200).json({ overview });
  } catch (err) {
    return next(err);
  }
}

export async function getTasks(req, res, next) {
  try {
    const { search = '', status = 'all', priority = 'all', sort = 'dueDateAsc' } = req.query;
    const now = new Date();

    // Always scope strictly to the authenticated user
    const filter = { user: req.user._id };

    if (status === 'pending') {
      filter.completed = false;
    } else if (status === 'completed') {
      filter.completed = true;
    } else if (status === 'overdue') {
      filter.completed = false;
      filter.dueDate = { $lt: now };
    } else if (status === 'upcoming') {
      filter.completed = false;
      filter.dueDate = { $gte: now };
    }

    if (priority && priority !== 'all') {
      if (!TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: 'Invalid priority filter' });
      }
      filter.priority = priority;
    }

    if (typeof search === 'string' && search.trim().length > 0) {
      const safePattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: safePattern }, { description: safePattern }];
    }

    let tasks;
    if (sort === 'priorityDesc') {
      const priorityRank = { high: 3, medium: 2, low: 1 };
      const rawTasks = await Task.find(filter).sort({ dueDate: 1 });
      tasks = rawTasks.sort((a, b) => {
        const diff = (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
        if (diff !== 0) return diff;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
    } else {
      let sortOption = { dueDate: 1, createdAt: -1 };
      if (sort === 'dueDateDesc') {
        sortOption = { dueDate: -1, createdAt: -1 };
      } else if (sort === 'newest') {
        sortOption = { createdAt: -1 };
      }
      tasks = await Task.find(filter).sort(sortOption);
    }

    const overview = await computeOverview(req.user._id);
    return res.status(200).json({ tasks, overview });
  } catch (err) {
    return next(err);
  }
}

export async function getTaskById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    return res.status(200).json({ task });
  } catch (err) {
    return next(err);
  }
}

export async function createTask(req, res, next) {
  try {
    const { title, description = '', priority = 'medium', dueDate } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Task title is required' });
    }

    if (!dueDate) {
      return res.status(400).json({ message: 'Due date and time are required' });
    }

    const parsedDate = new Date(dueDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid due date and time' });
    }

    if (!TASK_PRIORITIES.includes(priority)) {
      return res.status(400).json({ message: 'Priority must be low, medium, or high' });
    }

    // Explicitly bind task ownership to req.user._id
    const task = await Task.create({
      user: req.user._id,
      title: String(title).trim(),
      description: typeof description === 'string' ? description.trim() : '',
      priority,
      dueDate: parsedDate,
    });

    return res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const { title, description, priority, dueDate, completed } = req.body;

    if (title !== undefined) {
      const trimmed = String(title).trim();
      if (!trimmed) {
        return res.status(400).json({ message: 'Task title cannot be empty' });
      }
      task.title = trimmed;
    }

    if (description !== undefined) {
      task.description = typeof description === 'string' ? description.trim() : '';
    }

    if (priority !== undefined) {
      if (!TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: 'Priority must be low, medium, or high' });
      }
      task.priority = priority;
    }

    if (dueDate !== undefined) {
      const parsedDate = new Date(dueDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Invalid due date and time' });
      }
      task.dueDate = parsedDate;
    }

    if (completed !== undefined) {
      const nextCompleted = Boolean(completed);
      task.completed = nextCompleted;
      task.completedAt = nextCompleted ? new Date() : null;
    }

    await task.save();
    return res.status(200).json({
      message: 'Task updated successfully',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const nextCompleted =
      req.body && typeof req.body.completed === 'boolean'
        ? req.body.completed
        : !task.completed;

    task.completed = nextCompleted;
    task.completedAt = nextCompleted ? new Date() : null;
    await task.save();

    return res.status(200).json({
      message: nextCompleted ? 'Task marked as complete' : 'Task reopened',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const deleted = await Task.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Task not found' });
    }

    return res.status(200).json({
      message: 'Task deleted successfully',
      id: req.params.id,
    });
  } catch (err) {
    return next(err);
  }
}
