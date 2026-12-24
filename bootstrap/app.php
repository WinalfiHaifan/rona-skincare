<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(using: static fn() => require __DIR__.'/../routes/web.php')
    ->withMiddleware(static function (Middleware $middleware): void {
        // No web group cookies. Api::handle owns the session and CSRF lifecycle.
        $middleware->use([\Illuminate\Http\Middleware\ValidatePostSize::class]);
    })
    ->withExceptions(static function (Exceptions $exceptions): void {
        $exceptions->dontReport([\Rona\ApiError::class]);
        $exceptions->render(static function (\Rona\ApiError $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode());
        });
        $exceptions->shouldRenderJsonWhen(static fn(Request $request) => $request->is('api/*'));
    })->create();
