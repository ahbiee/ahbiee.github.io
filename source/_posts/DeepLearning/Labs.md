---
title: "用 NumPy 手作狀態轉移、線性迴歸與四分類"
date: 2026-11-15 03:46:45
tags: ["Deep Learning", "Python", "NumPy"]
categories: ["學習筆記", "Deep Learning"]
---

從一次矩陣乘法到手算分類器的梯度，整理六個實驗的做法、輸出與可以比較的指標。

<!-- more -->

## Lab 1.1　咖啡如何影響狀態轉移？

用一個三維向量記錄正常、疲倦與想睡的機率。每小時左乘一次轉移矩陣，矩陣的每一欄都代表從某個狀態出發的機率分配，因此每次更新後總機率仍是 1。

第一組模擬從三個不同的初始狀態出發，各走 24 小時。比較三張子圖，可以觀察初始狀態造成的差異如何隨時間縮小。

![三種起始狀態的 24 小時變化](/images/dl-labs/lab1_1_no_coffee.png)

第二組從正常狀態開始，只有 7 到 8 點及 13 到 14 點改用咖啡矩陣。程式的索引是更新後的時間，所以判斷條件寫成 8 和 14。例如原本疲倦時，下一小時回到正常的模型機率會由 5% 提高到 60%。這是題目設定的模擬，不能當成咖啡的實測效果。

![兩次切換轉移矩陣時的機率變化](/images/dl-labs/lab1_1_with_coffee.png)

## Lab 1.2　從誤差更新一條直線

將資料依目標值排序，排除兩端各十筆，再以其餘樣本更新斜率和截距。每筆資料先算預測值，接著將誤差乘上學習率，分別更新兩個參數。

```python
error = y - (weight * x + bias)
weight += learning_rate * error * x
bias += learning_rate * error
```

學習率設為 0.0001。經過 50 輪，直線約為 **ŷ = 2.9716x − 0.7969**，訓練 MSE 從 88.6132 降到 5.5015。由於篩選時使用了目標值，這組誤差只描述保留下來的訓練樣本。

![資料分布與最後的迴歸線](/images/dl-labs/lab1_2_regression.png)

![逐輪訓練 MSE](/images/dl-labs/lab1_2_loss.png)

## Lab 2　四分類的兩種輸出方式

輸入是形狀與紋理兩個特徵，標籤轉成四維 one-hot 向量。先打亂資料，切成八成訓練、兩成驗證，再用 NumPy 手算每筆樣本的梯度。權重是四列兩欄，所以用誤差向量和輸入向量的外積更新。

Sigmoid 讓四個輸出各自落在零與一之間。Softmax 把四個輸出正規化到總和為一。兩個版本都選最大分數的類別，並以驗證損失追蹤最佳輪次。

| 實驗 | 資料 | 輸出 | 學習率 | 最佳輪次 | 訓練準確率 | 驗證準確率 | 驗證損失 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2.1 | A | Sigmoid | 0.01 | 792 | 100.00% | 100.00% | 0.0088 |
| 2.2 | B | Sigmoid | 0.005 | 214 | 79.12% | 81.00% | 0.2552 |
| 2.3 | A | Softmax | 0.01 | 745 | 100.00% | 100.00% | 0.0081 |
| 2.4 | B | Softmax | 0.005 | 214 | 79.00% | 80.50% | 0.4535 |

### 怎麼讀這組結果？

同一份 Group A 資料上，兩者的驗證準確率都達到 100%，Softmax 最佳輪次早了 47 輪。換成 Group B 後，兩者分別為 81% 和 80.5%，只差 0.5 個百分點。這次實驗更值得追問的是 Group B 的分類邊界是否適合線性模型。

兩組使用不同資料、不同學習率，兩種輸出也搭配不同損失函數。比較時應以同一組的驗證準確率為主。若要確認差異是否穩定，下一步可以固定資料切分與學習率，重複多個亂數種子。

### Lab 2.1　Group A · Sigmoid

![lab2_1 訓練與驗證準確率](/images/dl-labs/lab2_1_accuracy.png)

![lab2_1 訓練與驗證損失](/images/dl-labs/lab2_1_loss.png)

### Lab 2.2　Group B · Sigmoid

![lab2_2 訓練與驗證準確率](/images/dl-labs/lab2_2_accuracy.png)

![lab2_2 訓練與驗證損失](/images/dl-labs/lab2_2_loss.png)

### Lab 2.3　Group A · Softmax

![lab2_3 訓練與驗證準確率](/images/dl-labs/lab2_3_accuracy.png)

![lab2_3 訓練與驗證損失](/images/dl-labs/lab2_3_loss.png)

### Lab 2.4　Group B · Softmax

![lab2_4 訓練與驗證準確率](/images/dl-labs/lab2_4_accuracy.png)

![lab2_4 訓練與驗證損失](/images/dl-labs/lab2_4_loss.png)
