<?php
declare(strict_types=1);
namespace OCA\CadSidebarPreview\AppInfo;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCA\Files\Event\LoadAdditionalScriptsEvent;
use OCA\CadSidebarPreview\Listener\LoadScripts;
final class Application extends App implements IBootstrap {
 public const APP_ID='cad_sidebar_preview';
 public function __construct(array $urlParams=[]) {parent::__construct(self::APP_ID,$urlParams);}
 public function register(IRegistrationContext $context): void {$context->registerEventListener(LoadAdditionalScriptsEvent::class,LoadScripts::class);}
 public function boot(IBootContext $context): void {}
}
