"""
Thực nghiệm so sánh các mô hình AI NLP tiếng Việt trên tập dữ liệu 10.000 thí sinh 2k9
(dataset/dataset_2k9_10000.csv) cho bài toán QC chất lượng tư vấn & dự đoán chốt nộp hồ sơ:
  1) TF-IDF (Unigram + Bigram) + LinearSVC / LogisticRegression  [Bắt keyword nhanh]
  2) Word2Vec (Skip-gram 128d) + Mean Sentence Vector + MLP      [Bắt ngữ nghĩa câu]
  3) PhoBERT (vinai/phobert-base-v2) fine-tuning                 [Ngữ cảnh sâu tiếng Việt]
  4) ViSoBERT (uitnlp/visobert) fine-tuning                      [Mạng xã hội / chat tiếng Việt]

Chạy cơ bản (CPU - TF-IDF & Word2Vec):
    python train_evaluate_nlp.py --data ../dataset/dataset_2k9_10000.csv

Chạy đầy đủ cả PhoBERT & ViSoBERT (khuyên dùng Google Colab GPU T4):
    python train_evaluate_nlp.py --data ../dataset/dataset_2k9_10000.csv --run-transformers --epochs 3
"""

import argparse
import json
import os
import re
import time
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import accuracy_score, f1_score, classification_report, confusion_matrix


def clean_vi(text: str) -> str:
    text = str(text or "").lower()
    text = re.sub(r"[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def run_tfidf_models(X_train, X_test, y_train, y_test):
    results = []
    vec = TfidfVectorizer(ngram_range=(1, 2), max_features=8000, sublinear_tf=True)
    t0 = time.time()
    X_tr = vec.fit_transform(X_train)
    X_te = vec.transform(X_test)

    for name, clf in [
        ("TF-IDF + LogisticRegression", LogisticRegression(max_iter=1000, C=2.0)),
        ("TF-IDF + LinearSVC", LinearSVC(C=1.0)),
    ]:
        t1 = time.time()
        clf.fit(X_tr, y_train)
        preds = clf.predict(X_te)
        elapsed = round(time.time() - t1, 2)
        acc = round(accuracy_score(y_test, preds) * 100, 2)
        f1 = round(f1_score(y_test, preds, average="macro") * 100, 2)
        print(f"\n=== {name} ===")
        print(f"Accuracy: {acc}% | Macro-F1: {f1}% | Train+Eval: {elapsed}s")
        print(classification_report(y_test, preds, digits=4))
        results.append({"model": name, "accuracy_pct": acc, "macro_f1_pct": f1, "time_sec": elapsed})
    return results


def run_word2vec_model(X_train, X_test, y_train, y_test):
    from gensim.models import Word2Vec

    t0 = time.time()
    tr_tokens = [s.split() for s in X_train]
    te_tokens = [s.split() for s in X_test]
    w2v = Word2Vec(sentences=tr_tokens, vector_size=128, window=5, min_count=2, sg=1, workers=4, epochs=10, seed=42)

    def sent_vec(tokens):
        vecs = [w2v.wv[w] for w in tokens if w in w2v.wv]
        return np.mean(vecs, axis=0) if vecs else np.zeros(128, dtype=np.float32)

    X_tr = np.vstack([sent_vec(t) for t in tr_tokens])
    X_te = np.vstack([sent_vec(t) for t in te_tokens])

    clf = MLPClassifier(hidden_layer_sizes=(128, 64), max_iter=50, random_state=42)
    clf.fit(X_tr, y_train)
    preds = clf.predict(X_te)
    elapsed = round(time.time() - t0, 2)
    acc = round(accuracy_score(y_test, preds) * 100, 2)
    f1 = round(f1_score(y_test, preds, average="macro") * 100, 2)
    print("\n=== Word2Vec (Skip-gram 128d) + MLP ===")
    print(f"Accuracy: {acc}% | Macro-F1: {f1}% | Train+Eval: {elapsed}s")
    print(classification_report(y_test, preds, digits=4))
    return {"model": "Word2Vec (Skip-gram 128d) + MLP", "accuracy_pct": acc, "macro_f1_pct": f1, "time_sec": elapsed}


def run_transformer_model(model_name, display_name, X_train, X_test, y_train, y_test, label2id, epochs=3, batch_size=16):
    import torch
    from torch.utils.data import Dataset, DataLoader
    from transformers import AutoTokenizer, AutoModelForSequenceClassification

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"\n=== Fine-tuning {display_name} ({model_name}) trên {device} ===")
    t0 = time.time()

    tokenizer = AutoTokenizer.from_pretrained(model_name)
    model = AutoModelForSequenceClassification.from_pretrained(model_name, num_labels=len(label2id)).to(device)

    class TextDataset(Dataset):
        def __init__(self, texts, labels):
            self.texts = list(texts)
            self.labels = [label2id[l] for l in labels]

        def __len__(self):
            return len(self.texts)

        def __getitem__(self, idx):
            enc = tokenizer(
                self.texts[idx],
                truncation=True,
                padding="max_length",
                max_length=160,
                return_tensors="pt",
            )
            item = {k: v.squeeze(0) for k, v in enc.items()}
            item["labels"] = torch.tensor(self.labels[idx], dtype=torch.long)
            return item

    tr_loader = DataLoader(TextDataset(X_train, y_train), batch_size=batch_size, shuffle=True)
    te_loader = DataLoader(TextDataset(X_test, y_test), batch_size=batch_size * 2)

    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-5, weight_decay=0.01)

    for ep in range(epochs):
        model.train()
        total_loss = 0.0
        for batch in tr_loader:
            optimizer.zero_grad()
            batch = {k: v.to(device) for k, v in batch.items()}
            out = model(**batch)
            out.loss.backward()
            optimizer.step()
            total_loss += out.loss.item()
        print(f"  Epoch {ep + 1}/{epochs} - loss: {total_loss / len(tr_loader):.4f}")

    model.eval()
    preds_ids, true_ids = [], []
    with torch.no_grad():
        for batch in te_loader:
            labels = batch.pop("labels").numpy()
            batch = {k: v.to(device) for k, v in batch.items()}
            logits = model(**batch).logits
            preds_ids.extend(torch.argmax(logits, dim=-1).cpu().numpy())
            true_ids.extend(labels)

    elapsed = round(time.time() - t0, 2)
    acc = round(accuracy_score(true_ids, preds_ids) * 100, 2)
    f1 = round(f1_score(true_ids, preds_ids, average="macro") * 100, 2)
    print(f"Accuracy: {acc}% | Macro-F1: {f1}% | Total Time: {elapsed}s")
    return {"model": display_name, "accuracy_pct": acc, "macro_f1_pct": f1, "time_sec": elapsed}


def main():
    parser = argparse.ArgumentParser(description="Benchmark TF-IDF, Word2Vec, PhoBERT, ViSoBERT on DNU 2k9 10k dataset")
    parser.add_argument("--data", default="../dataset/dataset_2k9_10000.csv")
    parser.add_argument("--run-transformers", action="store_true", help="Fine-tune PhoBERT & ViSoBERT (yêu cầu GPU)")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--max-samples", type=int, default=10000)
    args = parser.parse_args()

    df = pd.read_csv(args.data)
    if args.max_samples < len(df):
        df = df.sample(n=args.max_samples, random_state=42)

    df["clean_text"] = df["dialogue_transcript"].apply(clean_vi)
    X_train, X_test, y_train, y_test = train_test_split(
        df["clean_text"],
        df["qc_issue_label"],
        test_size=0.2,
        stratify=df["qc_issue_label"],
        random_state=42,
    )

    print(f"Dataset loaded: {len(df)} dòng 2k9 | Train: {len(X_train)} | Test: {len(X_test)}")
    labels = sorted(df["qc_issue_label"].unique())
    label2id = {l: i for i, l in enumerate(labels)}

    summary = []
    summary.extend(run_tfidf_models(X_train, X_test, y_train, y_test))
    summary.append(run_word2vec_model(X_train, X_test, y_train, y_test))

    if args.run_transformers:
        summary.append(
            run_transformer_model(
                "vinai/phobert-base-v2", "PhoBERT-base-v2", X_train, X_test, y_train, y_test, label2id, epochs=args.epochs
            )
        )
        summary.append(
            run_transformer_model(
                "uitnlp/visobert", "ViSoBERT", X_train, X_test, y_train, y_test, label2id, epochs=args.epochs
            )
        )

    out_path = os.path.join(os.path.dirname(__file__), "benchmark_results.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print("\n=== BẢNG TỔNG HỢP KẾT QUẢ THỰC NGHIỆM ===")
    print(pd.DataFrame(summary).to_string(index=False))
    print(f"\nĐã lưu kết quả tại: {out_path}")


if __name__ == "__main__":
    main()
