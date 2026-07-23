import enum


class UserRole(str, enum.Enum):
    ADMINISTRATOR = "administrator"
    FRAUD_ANALYST = "fraud_analyst"


class AccountStatus(str, enum.Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    DISABLED = "disabled"


class RiskLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class TransactionStatus(str, enum.Enum):
    APPROVED = "approved"
    UNDER_REVIEW = "under_review"
    BLOCKED = "blocked"


class RuleCategory(str, enum.Enum):
    AMOUNT = "amount"
    FREQUENCY = "frequency"
    DEVICE = "device"
    LOCATION = "location"
    SIM = "sim"
    AUTHENTICATION = "authentication"
    RECIPIENT = "recipient"
    BEHAVIOUR = "behaviour"


class AlertPriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AlertStatus(str, enum.Enum):
    OPEN = "open"
    ASSIGNED = "assigned"
    INVESTIGATING = "investigating"
    CLOSED = "closed"
    ESCALATED = "escalated"
