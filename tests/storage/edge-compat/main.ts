const limits = { memoryLimitMb:256, cpuTimeSoftLimitMs:2000, cpuTimeHardLimitMs:2000, workerTimeoutMs:150000 };
Deno.serve(async (request: Request) => {
    if (new URL(request.url).pathname !== '/decode') return new Response('not found', {status:404});
    try {
        const worker = await EdgeRuntime.userWorkers.create({ servicePath:'/service/worker', ...limits, noModuleCache:false, noNpm:true, allowRemoteModules:false, forceCreate:true, envVars:[], staticPatterns:['/service/worker/magick.wasm'] });
        return await worker.fetch(request);
    } catch (error) { return Response.json({ code:'runtime_error', detail:String(error) }, {status:500}); }
});

setTimeout(async () => {
    try {
        const cases = JSON.parse(await Deno.readTextFile('/service/fixtures/manifest.json'));
        const results = [];
        console.log('LIMITS ' + JSON.stringify(limits));
        for (const fixture of cases) {
            const bytes = await Deno.readFile('/service/fixtures/' + fixture.name + '.bin');
            const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(value=>value.toString(16).padStart(2,'0')).join('');
            if (hash !== fixture.sha256) throw new Error('Fixture integrity');
            const start = performance.now();
            const response = await fetch('http://127.0.0.1:9000/decode', {method:'POST',headers:{'accept-encoding':'identity'},body:bytes,signal:AbortSignal.timeout(30000)});
            const result = await response.json();
            const pass = result.code === fixture.expected && response.status === (fixture.expected === 'ok' ? 200 : 422) && (fixture.expected === 'ok' ? result.pixelHash === fixture.pixelHash && JSON.stringify(result.dimensions) === JSON.stringify(fixture.dimensions) : fixture.expected === 'decode' ? result.decoded === true : result.decoded === false);
            const entry = {name:fixture.name, bytes:fixture.bytes, expected:fixture.expected, status:response.status, pass, totalMs:performance.now()-start, ...result};
            console.log('CASE ' + JSON.stringify(entry));
            results.push(entry);
            await EdgeRuntime.userWorkers.tryCleanupIdleWorkers(0);
        }
        console.log('FINAL ' + JSON.stringify({ passed:results.filter(x=>x.pass).length,total:results.length }));
    } catch (error) { console.log('HARNESS_ERROR ' + String(error)); }
}, 1000);
