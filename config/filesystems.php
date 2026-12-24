<?php
// Rona has no public uploads or download routes. Only public/assets is web-facing.
return [
    'default' => 'local',
    'disks' => ['local' => [
        'driver' => 'local', 'root' => storage_path('app/private'), 'serve' => false,
    ]],
];
