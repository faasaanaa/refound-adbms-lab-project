
function errorHandler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    // MongoDB schema validation failure
    if (error.code === 121) {
        return res.status(400).json({
            message: "Data does not meet database validation rules"
        });
    }

    // MongoDB duplicate unique value
    if (error.code === 11000) {
        return res.status(409).json({
            message: "This record already exists"
        });
    }

    if (error.status === 400 || error.status === 413) {
        return res.status(error.status).json({
            message: "Invalid request or request too large"
        });
    }

    console.error(error.name, error.code || "");

    res.status(500).json({
        message: "Internal server error"
    });
}

module.exports = errorHandler;
