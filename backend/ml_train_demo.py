"""Train and save a scikit-learn model on synthetic data, with full evaluation metrics.

Usage:
    python ml_train_demo.py --output /path/to/model.joblib

The trained model is a RandomForestClassifier and expects feature vector:
[amount, rule_score, behaviour_score, graph_score]

Outputs:
    - Train/test accuracy
    - Precision
    - Recall
    - F1 Score
    - Confusion Matrix
    - ROC AUC (if available)
"""
import argparse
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


def make_synthetic(n=5000, random_state=42):
    rng = np.random.RandomState(random_state)
    amount = rng.exponential(scale=50.0, size=n)
    rule_score = rng.uniform(0, 100, size=n)
    behaviour = rng.uniform(0, 100, size=n)
    graph = rng.uniform(0, 100, size=n)
    prob = (0.4 * (rule_score / 100.0) + 0.3 * (behaviour / 100.0) + 0.2 * (graph / 100.0) + 0.1 * (amount / (amount.max() + 1)))
    y = (prob + rng.normal(scale=0.05, size=n)) > 0.5
    X = np.vstack([amount, rule_score, behaviour, graph]).T
    return X, y.astype(int)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--output", required=True)
    p.add_argument("--n", type=int, default=5000)
    args = p.parse_args()

    X, y = make_synthetic(n=args.n)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=1)
    clf = RandomForestClassifier(n_estimators=100, random_state=1)
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    y_prob = clf.predict_proba(X_test)[:, 1] if hasattr(clf, "predict_proba") else None

    print("=== Model Training Complete ===")
    print(f"Records used: {len(X)}  |  Train: {len(X_train)}  |  Test: {len(X_test)}")
    print(f"Train accuracy: {clf.score(X_train, y_train):.4f}")
    print(f"Test accuracy:  {accuracy_score(y_test, y_pred):.4f}")
    print(f"Precision:      {precision_score(y_test, y_pred, zero_division=0):.4f}")
    print(f"Recall:         {recall_score(y_test, y_pred, zero_division=0):.4f}")
    print(f"F1 Score:       {f1_score(y_test, y_pred, zero_division=0):.4f}")
    print(f"Confusion Matrix:\n  {confusion_matrix(y_test, y_pred).tolist()}")
    if y_prob is not None:
        print(f"ROC AUC:        {roc_auc_score(y_test, y_prob):.4f}")
    else:
        print("ROC AUC:        N/A (model has no predict_proba)")

    joblib.dump(clf, args.output)
    print(f"\nSaved model to {args.output}")


if __name__ == "__main__":
    main()
