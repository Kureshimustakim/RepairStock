/* What a stock part is called on screen. A part is one mark of a model: lists show the
 * model once, with its marks below. */

export const modelName = (row) => [row.company, row.model_name].filter(Boolean).join(' ');

/** "Mercury AAA", or '' for a part that has neither a mark nor a quality. */
export const markName = (row) => [row.mark, row.quality].filter(Boolean).join(' ');

/** At or below its warning limit, or none left. */
export const isLow = (row) => row.count === 0 || (row.low_limit > 0 && row.count <= row.low_limit);

const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0);

/** Rows of the same model and category together: [{ key, rows, count, value }], in
 * the order they come. */
export function byModel(rows) {
    const models = new Map();
    rows.forEach((row) => {
        const key = [row.company, row.model_name, row.part_type].join('|').toLowerCase();
        if (models.has(key)) models.get(key).push(row);
        else models.set(key, [row]);
    });
    return [...models].map(([key, list]) => ({ key, rows: list, count: sum(list, 'count'), value: sum(list, 'total_cost') }));
}
