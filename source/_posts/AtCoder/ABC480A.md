---
title: "AtCoder ABC480A - ADjacent"
mathjax: true
description: "讀出 A 與 D 在四個位置中的索引。排除兩組對角位置後，剩下的組合都共用一條邊。"
date: 2026-10-24 02:37:12
tags: ["Competitive Programming","AtCoder","枚舉"]
categories: ["解題紀錄","AtCoder"]
---

[查看原題](https://atcoder.jp/contests/abc480/tasks/abc480_a)

<!-- more -->

<!-- cp:auto -->
## 解題思路

讀出 A 與 D 在四個位置中的索引。排除兩組對角位置後，剩下的組合都共用一條邊。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(1) | O(1) |

## 程式碼

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    int a, d;

    char x;
    for(int i=0; i<4; ++i){
        cin >> x;
        if(x == 'A') a = i;
        if(x == 'D') d = i;
    }
    if((a == 0 && d == 3) || (a == 3 && d == 0) || (a == 1 && d == 2) || (a == 2 && d == 1)) cout << "No\n";
    else cout << "Yes\n";
    return 0;
}
```
<!-- /cp:auto -->
