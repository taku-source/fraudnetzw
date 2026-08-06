import os
from typing import Optional

try:
    import numpy as np
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import (
        accuracy_score,
        precision_score,
        recall_score,
        f1_score,
        confusion_matrix,
        roc_auc_score,
    )
    import joblib
    SKLEARN_AVAILABLE = True
except Exception:
    SKLEARN_AVAILABLE = False


def compute_metrics(y_true, y_pred, y_prob=None) -> dict:
    if not SKLEARN_AVAILABLE:
        raise RuntimeError("scikit-learn is not installed")
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4) if y_prob is not None else None,
    }


def train_model_from_data(X, y, test_size=0.2, random_state=42):
    if not SKLEARN_AVAILABLE:
        raise RuntimeError("scikit-learn is not installed")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=random_state)
    clf = RandomForestClassifier(n_estimators=100, random_state=random_state)
    clf.fit(X_train, y_train)
    y_pred = clf.predict(X_test)
    y_prob = clf.predict_proba(X_test)[:, 1] if hasattr(clf, "predict_proba") else None
    metrics = compute_metrics(y_test, y_pred, y_prob)
    return clf, metrics


def save_model(model, path: str):
    if not SKLEARN_AVAILABLE:
        raise RuntimeError("scikit-learn is not installed")
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    joblib.dump(model, path)


def load_model(path: str):
    if not SKLEARN_AVAILABLE or not os.path.exists(path):
        return None
    return joblib.load(path)
