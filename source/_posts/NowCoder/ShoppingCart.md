---
title: "NowCoder HJ16 - 購物單"
mathjax: true
description: "每件主件連同附件形成一組。只比較主件、主件配一個附件、主件配兩個附件等合法組合，預算 n 從大到小更新，m 是物品數。"
date: 2026-10-17 21:27:04
tags: ["Competitive Programming","NowCoder","背包DP"]
categories: ["解題紀錄","NowCoder"]
---

[查看原題](https://www.nowcoder.com/practice/f9c6f980eeec43ef85be20755ddbeaf4)

<!-- more -->

<!-- cp:auto -->
## 解題思路

每件主件連同附件形成一組。只比較主件、主件配一個附件、主件配兩個附件等合法組合，預算 n 從大到小更新，m 是物品數。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(nm) | O(n+m) |

## 程式碼

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, m;
    while(cin >> n >> m){
        vector<int> cost(m+1, 0), val(m+1, 0), f(m+1, 0);
        vector<vector<int>> child(m+1);
        for(int i=1; i<=m; ++i){
            int a;
            cin >> cost[i] >> a >> f[i];
            val[i] = cost[i] * a;
            if(f[i]) child[f[i]].push_back(i);
        }

        vector<int> dp(n+1, 0);
        for(int i=1; i<=m; ++i){
            if(f[i] == 0){
                for(int j = n; j >= cost[i]; --j){
                    dp[j] = max(dp[j], dp[j - cost[i]] + val[i]); // only parent
                    if(child[i].size() > 0){ // choose one child
                        for(int k = 0; k < child[i].size(); ++k){
                            if(j - cost[i] - cost[child[i][k]] >= 0) dp[j] = max(dp[j], dp[j - cost[i] - cost[child[i][k]]] + val[i] + val[child[i][k]]);
                        }
                    }
                    if(child[i].size() > 1){ // choose both child
                        if(j - cost[i] - cost[child[i][0]] - cost[child[i][1]] >= 0) dp[j] = max(dp[j], dp[j - cost[i] - cost[child[i][0]] - cost[child[i][1]]] + val[i] + val[child[i][0]] + val[child[i][1]]);
                    }
                }
            }
        }

        cout << dp[n] << '\n';
    }
    return 0;
}
```
<!-- /cp:auto -->
