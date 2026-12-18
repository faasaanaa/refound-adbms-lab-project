const categories = ["Electronics", "Accessories", "Documents", "Bags", "Books", "Clothing", "Keys", "Other"];

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

function reportFields(body = {}) {
    const fields = {};
    for (const key of ["title", "type", "category", "location", "description", "brand", "color"]) {
        fields[key] = clean(body[key]);
    }
    return { ...fields, occurredAt: clean(body.occurredAt) };
}

function reportError(report) {
    if (!["found", "lost"].includes(report.type)) return "Choose Lost or Found.";
    if (report.title.length < 3 || report.title.length > 100) return "Use 3 to 100 characters for the item name.";
    if (!categories.includes(report.category)) return "Choose an item category.";
    if (report.location.length < 2 || report.location.length > 150) return "Use 2 to 150 characters for the campus location.";
    const date = new Date(report.occurredAt);
    if (!report.occurredAt || !Number.isFinite(date.getTime()) || date > new Date()) return "Enter a valid date and time in the past.";
    if (report.description.length > 2000 || report.brand.length > 100 || report.color.length > 50) return "Shorten the description, brand or colour.";
    return null;
}

module.exports = { categories, clean, reportFields, reportError };
