Section 4.5 output
ahmadfawad@Fadi:~/devops/devops-project$ PORT=eighty node tools/server.js; echo "exit code: $?"
PORT must be a whole number from 0 to 65535, got "eighty"
exit code: 1

Task 2: Log lines 200 and 404 :-
ahmadfawad@Fadi:~/devops/devops-project$ make serve
node tools/server.js
{"time":"2026-12-06T13:55:47.390Z","msg":"listening","port":3000,"env":"development","startup_ms":404}
{"time":"2026-12-06T13:55:58.792Z","method":"GET","path":"/notes.html","status":200,"ms":15}
{"time":"2026-12-06T13:55:58.823Z","method":"GET","path":"/nope.html","status":404,"ms":4}
{"time":"2026-12-06T13:55:58.847Z","method":"GET","path":"/package.json","status":404,"ms":2}

5.2 Filter it with a pipe
ahmadfawad@Fadi:~/devops/devops-project$ node tools/server.js | grep '"status":404'
{"time":"2026-12-06T14:41:55.327Z","method":"GET","path":"/nope.html","status":404,"ms":1}
{"time":"2026-12-06T14:41:55.353Z","method":"GET","path":"/package.json","status":404,"ms":2}

3 Disposability — fast start, clean stop

6.1 A clean stop
ahmadfawad@Fadi:~/devops/devops-project$ PORT=8080 node tools/server.js &
sleep 1
curl -s localhost:8080/health
kill -TERM $!
wait $!; echo "exit code: $?"
[1] 5127
{"time":"2026-12-06T14:53:08.463Z","msg":"listening","port":8080,"env":"development","startup_ms":253}
{"status":"ok","version":"1.2.0","env":"development"}{"time":"2026-12-06T14:53:09.306Z","method":"GET","path":"/health","status":200,"ms":14}
{"time":"2026-12-06T14:53:09.310Z","msg":"shutting down","signal":"SIGTERM"}
{"time":"2026-12-06T14:53:09.314Z","msg":"stopped"}
[1]+  Done                    PORT=8080 node tools/server.js
exit code: 0
ahmadfawad@Fadi:~/devops/devops-project$

6.2 What happens without a handler
1] 5247
[1]+  Terminated              node -e "require('http').createServer().listen(8081)"
exit code: 143
ahmadfawad@Fadi:~/devops/devops-project$

And SIGKILL cannot be handled at all :-
[1] 5332
[1]+  Killed                  PORT=8082 node tools/server.js
exit code: 137

4 Two copies, and why a process must keep no state

7.2 Plant the mistake
ahmadfawad@Fadi:~/devops/devops-project$ PORT=3001 node tools/server.js > /dev/null &
PORT=3002 node tools/server.js > /dev/null &
sleep 1
for p in 3001 3001 3002 3001 3002; do curl -s localhost:$p/visits; done
[1] 6900
[2] 6901
visits: 1
visits: 2
visits: 1
visits: 3
visits: 2
ahmadfawad@Fadi:~/devops/devops-project$

The Restart Result 
[3] 7078
[1]   Done                    PORT=3001 node tools/server.js > /dev/null
visits: 1

Why did no copy reach 5?
The five requests were split between two separate processes, and each process kept its own in-memory visits counter, so each counted only the requests it received (3 and 2). When one copy was restarted, its counter was lost and began again at 1, because state held inside a process disappears with the process.


5 The service in the pipeline
output table :

✔ only .html files are served (7.022683ms)
ℹ tests 18
ℹ suites 0
ℹ pass 18
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 556.094578
ℹ start of coverage report
ℹ ----------------------------------------------------------------------
ℹ file                  | line % | branch % | funcs % | uncovered lines
ℹ ----------------------------------------------------------------------
ℹ test                  |        |          |         |
ℹ  build.test.js        | 100.00 |   100.00 |  100.00 |
ℹ  config.test.js       | 100.00 |   100.00 |  100.00 |
ℹ  duplicates.test.js   | 100.00 |   100.00 |  100.00 |
ℹ  render.test.js       | 100.00 |   100.00 |  100.00 |
ℹ  server.test.js       | 100.00 |   100.00 |  100.00 |
ℹ tools                 |        |          |         |
ℹ  build.js             |  94.44 |    83.33 |  100.00 | 35-36
ℹ  config.js            | 100.00 |   100.00 |  100.00 |
ℹ  duplicates.js        | 100.00 |   100.00 |  100.00 |
ℹ  server.js            |  86.90 |    91.30 |   86.67 | 74-84
ℹ ----------------------------------------------------------------------
ℹ all files             |  95.56 |    95.95 |   95.35 |
ℹ ----------------------------------------------------------------------
ℹ end of coverage report


PR Url:
https://github.com/Fawad205/Devops-project/pull/19
Smoke Test :
url :https://github.com/Fawad205/Devops-project/actions/runs/47668351048/job/146141520471
output:-
Run PORT=8080 APP_ENV=ci node tools/server.js &
{"time":"2026-12-06T15:40:56.847Z","msg":"listening","port":8080,"env":"ci","startup_ms":28}
{"status":"ok","version":"1.2.0","env":"ci"}{"time":"2026-12-06T15:40:57.831Z","method":"GET","path":"/health","status":200,"ms":2}

6 ASSESSED — A twelve-factor audit of your service

TAble :

## Task 6: Twelve-factor audit

| Factor | Verdict | Evidence |
|---|---|---|
| I Codebase | Yes | `git remote -v` shows a single `origin` (https://github.com/Fawad205/Devops-project.git). All work goes through branches and PRs into one `main` (PR #17, #19). |
| II Dependencies | Yes | `package.json` declares `markdown-it` in `dependencies` and eslint, `@eslint/js`, `globals` in `devDependencies`. `package-lock.json` pins versions and CI runs `npm ci` (`ci.yml` line 82). `server.js` uses only `http`, `fs`, `path`. |
| III Config | Yes | `tools/config.js` lines 3-12 read `PORT`, `SITE_DIR`, `APP_ENV` from the environment. Same code ran on 3000 (`development`) and 8080 (`staging`) with no edit. `PORT=eighty` exits with code 1. |
| IV Backing services | Not yet applicable | The service has no database, cache or queue; it only reads `out/` from disk. Lab 10 adds a backing service with Docker Compose. |
| V Build, release, run | Partly | Build: `make build` writes `out/`. Release: `make package` runs `npm pack` (`fawad205-devops-pipeline-1.2.0.tgz`). Run: `make serve` / `npm start`. But `make serve` depends on `build`, and `"files": ["tools/", "README.md"]` leaves `out/` out of the release. |
| VI Processes | Yes | `server.js` keeps no state between requests. The in-memory `visits` experiment gave `1, 2, 1, 3, 2` across two copies and reset to `1` after a restart; it was discarded with `git restore` and `grep -rn visits tools/` prints nothing. |
| VII Port binding | Yes | `server.listen(config.port, ...)` in `start()` (`tools/server.js`). Node's own `http` module serves requests on whatever `PORT` it is given; no external web server. |
| VIII Concurrency | Partly | Two copies ran on ports 3001 and 3002 from one codebase with different `APP_ENV`. No load balancer yet to share requests between them (Lab 10), so this was shown by hand only. |
| IX Disposability | Yes | `startup_ms` in the `listening` log line (71-82 ms in test runs). `shutdown()` is wired to `SIGTERM` and `SIGINT`, closes the server and logs `stopped`; exit code 0 with the handler, 143 without it, 137 on SIGKILL. |
| X Dev/prod parity | Partly | All four `setup-node` steps in `ci.yml` use `'24'` (lines 16, 27, 64, 80), but my laptop shows `node -v` = `v22.23.4`. Same `make` targets run in both places. |
| XI Logs | Yes | `log()` (`tools/server.js` line 13) uses `console.log(JSON.stringify(...))`: one JSON line per event on stdout. `grep` for `writeFile` and `createWriteStream` finds nothing, so no log file. Filtered with `grep '"status":404'`. |
| XII Admin processes | Yes | One-off tasks (`make build`, `make package`, `make lint`, `make coverage`, `node tools/build.js`) run from the same codebase and are defined in the `Makefile` and `package.json`. |

### 1. Weakest factor

Factor IV (backing services) is furthest from "Yes" because the service has no backing service, so it cannot be shown at all and is marked "Not yet applicable". Among the rows that apply, factor V is the weakest. The fix is to make the release contain everything needed to run by building `out/` into the artifact, and to add a real backing service (a database or cache whose address comes from the environment). I expect Lab 09 (the container image) to fix V and Lab 10 (Docker Compose) to provide IV.

### 2. The artifact

Yes, it is a problem. Factor V wants build, release and run strictly separated, and a release should be the build output combined with config, ready to run. My `npm pack` file contains `tools/` and `README.md` (the `"files"` field in `package.json`) but not `out/`, so a machine that unpacks it has no pages to serve until `make build` is run there. The run stage still has to do build work, and `make serve` hides this by depending on `build`. The fix is to include the built pages in the artifact, or to build them once when the image is made in Lab 09.

### 3. A design choice

Exiting with code 1 on a bad `PORT` costs availability: a typo such as `PORT=eighty` stops the service from starting, so a bad deploy stays down until someone corrects the value. What it prevents is worse: a service that quietly falls back to 3000 while the load balancer or health check looks at another port. That service looks healthy but answers nobody, and it is much harder to diagnose than a crash with a clear message at start-up. Failing fast turns a hidden misconfiguration into an immediate, visible one.



Q1.Why could ~/hard.js not run twice, and which factor does the fix belong to?
Ans: Because mein port 3000 are already written in code So 2 proccesses don not able to listen on same port 
For Fix: Port name came from Env variable and it is the work of factor 3  
output :Error: listen EADDRINUSE: address already in use :::300 Q2.What would go wrong if the service wrote its logs to /var/log/site.log instead of standard output, once there 
are ten copies?
Ans: All 10 copies run on diffrent machines and they creates their own files . so if all 10 files are on same ,achine they were easy to find them 

Qs3.A teammate removes the SIGTERM handler "because the service still stops". What changes, and when would anyone 
notice?
Ans: Without the handler, SIGTERM kills the process immediately with exit code 143. server.close() never runs, so any requests in flight at that moment are cut off mid-response, and the "shutting down" and "stopped" log lines never appear. The service still appears to stop, so a quick manual test shows no difference. Nobody would notice until a platform such as Docker or Kubernetes sends SIGTERM during a deployment or scale-down while the service is under load, and users' requests start failing, or the platform starts reporting exit code 143 instead of 0.

Q4.Why do the tests use port: 0?
Port 0 tells the operating system to pick any free port, so the tests never depend on a fixed port number. This means they cannot clash with a service you left running on 3000, or with other test files or CI jobs running at the same time, because each run gets its own free port. The test reads the real port afterwards from server.address().port and builds its URL from that.

Q5.Why is the pipeline now on Node 24, and why does that date matter to a team?
Node 22 stops receiving security fixes on 30 April 2027, which is about when this semester ends, while Node 24 is supported until 30 April 2028. A pipeline pinned to a version that no longer gets security fixes is a slow-moving defect: nothing breaks on the day support ends, but newly found vulnerabilities in Node are never patched, and the team is forced into a rushed upgrade later. Moving now lets the team upgrade on its own schedule, with tests and a smoke test already in place to catch problems. It also supports factor X (dev/prod parity), because the CI runner and the laptop should run the same version. I chose 24 rather than 26 because it has been stable longer and the tools in the pipeline are well tested on it.

Qs7.use fallback ?
No i can not use fallback i used lab 7
