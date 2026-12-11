---
title: "UVa 10385 - Duathlon"
mathjax: true
date: 2026-06-08 22:58:18
tags: ["Competitive Programming","UVa","三分搜尋"]
categories: ["解題紀錄","UVa"]
---

[查看原題](https://onlinejudge.org/external/103/10385.pdf)

<!-- more -->

<!-- cp:auto -->
## 解題思路

設跑步距離後，自行車距離便確定。以最快對手的時間減去自己的時間作為優勢，對這個分段線性凹函數做 I 輪三分搜尋。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(nI) | O(n) |

## 程式碼

```cpp
#include <bits/stdc++.h>
using namespace std;

const int MAXN = 25;
double t, u[MAXN], v[MAXN];
int n;

double cal(double rd){
    double cd = t - rd;
    double ans = 1e8; 
    double TC = rd/u[n-1] + cd/v[n-1];
    for(int i=0; i<n-1; ++i){
        double tmp = rd/u[i] + cd/v[i];
        ans = min(ans, tmp-TC);
    }
    return ans;
}

int main() {
    while(cin >> t){
        cin >> n;
        for(int i=0; i<n; ++i){
            cin >> u[i] >> v[i];
        }
        double l = 0, r = t;
        for(int i=0; i<100; ++i){
            double lm = l + (r-l) / 3;
            double rm = r - (r-l) / 3;
            if(cal(lm) > cal(rm)) r = rm;
            else l = lm;
        }
        if(cal(l) < 0.00) cout << "The cheater cannot win.\n";
        else printf("The cheater can win by %.0f seconds with r = %.2lfkm and k = %.2lfkm.\n", cal(l) * 3600, l, 100-l);
    }
    return 0;
}
```
<!-- /cp:auto -->
