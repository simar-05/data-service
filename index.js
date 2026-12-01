const express = require('express');

const app = express();
const PORT = 3001;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const VALID_UNITS = ['day', 'week', 'month', 'year'];
const VALID_DIRECTIONS = ['next', 'previous'];
const SINGLE_DATE_OFFSETS = {
    today: 0,
    tomorrow: 1,
    yesterday: -1,
};

app.use(express.json());

// Format a Date instance as a YYYY-MM-DD string
function toIsoDateString(date) {
    return date.toISOString().substring(0, 10);
}

// Parse a YYYY-MM-DD string in UTC and reject invalid calendar dates (e.g., Feb 30)
function parseUtcDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return date;
}

function addDays(date, days) {
    const updated = new Date(date);
    updated.setDate(updated.getDate() + days);
    return updated;
}

function addMonths(date, months) {
    const updated = new Date(date);
    const originalDay = updated.getDate();

    // Clamp to the last day of the target month so shorter months don't overflow
    updated.setDate(1);
    updated.setMonth(updated.getMonth() + months);

    const lastDay = new Date(
        updated.getFullYear(),
        updated.getMonth() + 1,
        0
    ).getDate();

    updated.setDate(Math.min(originalDay, lastDay));
    return updated;
}

function addYears(date, years) {
    const updated = new Date(date);
    const originalMonth = updated.getMonth();

    updated.setFullYear(updated.getFullYear() + years);

    // Roll back from March 1 to Feb 28 when shifting Feb 29 into a non-leap year
    if (updated.getMonth() !== originalMonth) {
        updated.setDate(0);
    }

    return updated;
}

function calculateRelativeDate(direction, unit, number, baseDate = new Date()) {
    const amount = direction === 'previous' ? -number : number;

    if (unit === 'day') {
        return addDays(baseDate, amount);
    }
    if (unit === 'week') {
        return addDays(baseDate, amount * 7);
    }
    if (unit === 'month') {
        return addMonths(baseDate, amount);
    }
    return addYears(baseDate, amount);
}

// Calculate whole calendar days between initial_date and target_date
app.post('/daysRemaining', (req, res) => {
    const { initial_date, target_date } = req.body;
    const startDate = parseUtcDate(initial_date);
    const dueDate = parseUtcDate(target_date);

    if (!startDate || !dueDate) {
        return res.status(400).json({
            error: 'Both dates must be valid YYYY-MM-DD dates',
        });
    }

    const daysRemaining = Math.round((dueDate - startDate) / MS_PER_DAY);
    return res.status(200).json({ days_remaining: daysRemaining });
});

// Convert "today", "tomorrow", or "yesterday" into a YYYY-MM-DD date
app.post('/dateStringSingle', (req, res) => {
    const { dateString } = req.body;

    if (typeof dateString !== 'string') {
        return res.status(400).json({
            error: 'dateString must be a string',
        });
    }

    if (!Object.prototype.hasOwnProperty.call(SINGLE_DATE_OFFSETS, dateString)) {
        return res.status(400).json({
            error: "dateString invalid. Must be 'tomorrow', 'today', or 'yesterday'",
        });
    }

    const targetDate = addDays(new Date(), SINGLE_DATE_OFFSETS[dateString]);
    return res.status(200).json({ date_returned: toIsoDateString(targetDate) });
});

// Calculate a relative date from direction ("next"/"previous"), unit, and integer number
app.post('/dateStringMulti', (req, res) => {
    const { direction, unit, number } = req.body;

    if (!Number.isInteger(number)) {
        return res.status(400).json({
            error: 'number must be an integer',
        });
    }

    if (!VALID_UNITS.includes(unit)) {
        return res.status(400).json({
            error: 'unit must be day, week, month, or year',
        });
    }

    if (!VALID_DIRECTIONS.includes(direction)) {
        return res.status(400).json({
            error: 'direction must be next or previous',
        });
    }

    const targetDate = calculateRelativeDate(direction, unit, number);
    return res.status(200).json({ date_returned: toIsoDateString(targetDate) });
});

app.listen(PORT, () => {
    console.log(`Microservice listening on http://localhost:${PORT}...`);
});
