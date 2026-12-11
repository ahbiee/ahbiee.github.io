---
title: "AtCoder ABC412A - Task Failed Successfully"
mathjax: true
description: "每天比較原定數量和完成數量，只有完成數量嚴格較大時才累加，無須保存歷史資料。"
date: 2026-07-03 03:23:32
tags: ["Competitive Programming","AtCoder","模擬"]
categories: ["解題紀錄","AtCoder"]
---

[查看原題](https://atcoder.jp/contests/abc412/tasks/abc412_a)

<!-- more -->

<!-- cp:auto -->
## 解題思路

每天比較原定數量和完成數量，只有完成數量嚴格較大時才累加，無須保存歷史資料。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(n) | O(1) |

## 程式碼

```cpp
#include <iostream>

using namespace std;

int main(){
    int tasks, completed, days, counter;
    cin >> days;
    counter = 0;
    while(days--){
        cin >> tasks >> completed;
        if(completed > tasks) counter++;
    }
    cout << counter;
}
```
<!-- /cp:auto -->
