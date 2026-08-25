"""Train a RandomForest on test_transactions.csv and save model.joblib

This script reads `test_transactions.csv`, engineers simple features,
creates synthetic labels using reasonable heuristics, trains a RandomForest,
prints evaluation metrics and saves the model to the given output path.

Usage:
    python train_from_csv.py --input test_transactions.csv --output model.joblib
"""
import argparse
import csv
import random
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix, precision_score, recall_score
import joblib
import hashlib


def load_and_build_features(path):
    rows = []
    with open(path, newline='', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(r)
    X = []
    y = []
    for r in rows:
        try:
            amount = float(r.get('amount') or 0.0)
        except Exception:
            amount = 0.0
        # synthesize rule/behaviour/graph scores from amount and randomness
        # higher amounts more likely to have high rule score
        rule_score = min(100.0, max(0.0, (amount / (amount + 1000.0)) * 120.0 + random.uniform(-10, 10)))
        behaviour_score = min(100.0, max(0.0, random.uniform(0, 60) + (0.03 * rule_score)))
        graph_score = min(100.0, max(0.0, random.uniform(0, 70) + (0.02 * rule_score)))
        # derive a deterministic occupation for the sender_id so model sees occupation signal
        sender_id = r.get('sender_id') or ''
        # simple deterministic mapping based on a hash of sender_id
        occ_choices = ['money changer', 'merchant', 'small business', 'cash courier', 'market vendor', 'agent', 'farmer', 'teacher']
        h = hashlib.sha256(sender_id.encode('utf-8')).hexdigest()
        idx = int(h[:8], 16) % len(occ_choices)
        occupation = occ_choices[idx]
        # map occupation to numeric occupation_score similar to runtime heuristic
        if occupation in ['money changer', 'cash courier', 'agent']:
            occupation_score = 80.0
        elif occupation in ['merchant', 'market vendor', 'small business']:
            occupation_score = 50.0
        else:
            occupation_score = 10.0
        # label heuristic: high amounts or high rule/graph/behaviour more likely fraud
        fraud_prob = (0.45 * (rule_score / 100.0) + 0.25 * (behaviour_score / 100.0) + 0.2 * (graph_score / 100.0) + 0.1 * (amount / (amount + 5000.0)))
        label = 1 if (fraud_prob + random.uniform(-0.15, 0.15)) > 0.5 else 0
        X.append([amount, rule_score, behaviour_score, graph_score, occupation_score])
        y.append(label)
    return np.array(X), np.array(y)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--input', default='test_transactions.csv')
    p.add_argument('--output', default='model.joblib')
    args = p.parse_args()

    print('Loading and building features from', args.input)
    X, y = load_and_build_features(args.input)
    if len(y) < 10:
        raise SystemExit('Not enough rows to train (need at least 10)')

    print('Dataset size:', X.shape)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
    clf = RandomForestClassifier(n_estimators=200, random_state=42, class_weight='balanced')
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    print('\nClassification report:')
    print(classification_report(y_test, y_pred, digits=3))
    print('Confusion matrix:')
    print(confusion_matrix(y_test, y_pred))
    print('Precision:', precision_score(y_test, y_pred, zero_division=0))
    print('Recall:', recall_score(y_test, y_pred, zero_division=0))

    print('Saving model to', args.output)
    joblib.dump(clf, args.output)
    print('Done.')


if __name__ == '__main__':
    main()
