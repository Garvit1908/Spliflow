class ApiResponse {
    constructor(statusCode, message, data = null) {
        this.statusCode = statusCode;
        this.success = statusCode < 400;
        this.message = message;
        if (data !== null) {
            Object.assign(this, data);
        }
    }

    send(res) {
        const { statusCode, ...body } = this;
        return res.status(statusCode).json(body);
    }
}

module.exports = ApiResponse;
