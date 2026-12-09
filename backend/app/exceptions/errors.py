"""Custom exceptions for SharePlate.

Every exception carries an HTTP status code and a short code name so the
central error handler (added in main.py) can turn it into a JSON response.
"""


class AppException(Exception):
    status_code = 500
    code = "AppException"

    def __init__(self, message="Something went wrong.", details=None):
        super().__init__(message)
        self.message = message
        self.details = details or {}


class ValidationError(AppException):
    status_code = 422
    code = "ValidationError"


class AuthenticationError(AppException):
    status_code = 401
    code = "AuthenticationError"


class AuthorizationError(AppException):
    status_code = 403
    code = "AuthorizationError"


class NotFoundError(AppException):
    status_code = 404
    code = "NotFoundError"


class DuplicateError(AppException):
    status_code = 409
    code = "DuplicateError"


class ExpiredListingError(AppException):
    status_code = 409
    code = "ExpiredListingError"


class InsufficientQuantityError(AppException):
    status_code = 409
    code = "InsufficientQuantityError"


class InvalidStatusTransitionError(AppException):
    status_code = 409
    code = "InvalidStatusTransitionError"
