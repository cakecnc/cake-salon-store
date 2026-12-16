<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/common.php';
function stop(int $s):never{echo json_encode(['code'=>$s]);exit;}
$authenticated=true;$csrf='demo';$path='/studio-event';
define('OWNER',hash('sha256','admin@example.test'));
$_SERVER['HTTP_X_CAKE_ACTION']=$argv[1];
$_SESSION=['until'=>time()+300,'key'=>'synthetic'.$argv[2],'mail'=>lockmail($argv[2].'@example.test'),'analytics'=>true];
require __DIR__.'/test-handler.php';
