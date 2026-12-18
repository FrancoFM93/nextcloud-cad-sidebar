<?php
declare(strict_types=1);
namespace OCA\CadSidebarPreview\Listener;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCA\Files\Event\LoadAdditionalScriptsEvent;
use OCP\Util;
final class LoadScripts implements IEventListener {
 public function handle(Event $event): void {
  if($event instanceof LoadAdditionalScriptsEvent) Util::addInitScript('cad_sidebar_preview','sidebar');
 }
}
