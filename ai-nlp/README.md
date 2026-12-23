# Module Thực nghiệm AI NLP (TF-IDF · Word2Vec · PhoBERT · ViSoBERT)

Thư mục này chứa bộ mã nguồn thực nghiệm học máy / xử lý ngôn ngữ tự nhiên tiếng Việt trên tập dữ liệu **10.000 thí sinh 2k9** (`../dataset/dataset_2k9_10000.csv`) cho bài toán **QC chất lượng tư vấn tuyển sinh** và **dự đoán chốt nộp hồ sơ**.

## Kiến trúc kết hợp (Hybrid)
- **Trên bản Web Online (Render Free 512MB RAM):** Chạy trực tiếp engine **TF-IDF (Unigram + Bigram) + Cosine Similarity** (`backend/src/services/aiNlp.service.js`) phản hồi tức thời (<10ms), phân tích tin nhắn / bản ghi voice transcript, chấm điểm QC và gợi ý ngành trong 59 ngành ĐH Đại Nam.
- **Trên môi trường thực nghiệm Python / Google Colab GPU:** Fine-tune và so sánh đối chứng 4 mô hình:
  1. `TF-IDF + LogisticRegression`
  2. `TF-IDF + LinearSVC`
  3. `Word2Vec (Skip-gram 128d) + MLP`
  4. `PhoBERT (vinai/phobert-base-v2)` & `ViSoBERT (uitnlp/visobert)`

## Cách chạy trên Google Colab (Khuyên dùng – GPU T4 miễn phí)
1. Tải tệp `DNU_NLP_PhoBERT_ViSoBERT_Colab.ipynb` lên [Google Colab](https://colab.research.google.com/).
2. Chọn **Runtime → Change runtime type → T4 GPU**.
3. Bấm **Run All** để tự động huấn luyện, xuất bảng Accuracy / Macro-F1 và biểu đồ `nlp_benchmark_chart.png` đưa vào Chương 4 báo cáo đồ án.
