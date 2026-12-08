<?php
class eventclass_newsreplyfriend  extends TableEventsBase {
	
	function init() {
		$this->events = array(
	'BeforeAdd' => true 
);
		$this->fieldValues = array(
	'filterLimit' => array(
		 
	),
	'mapIcon' => array(
		 
	),
	'viewCustom' => array(
		 
	),
	'lookupWhere' => array(
		 
	),
	'viewFileText' => array(
		 
	),
	'defaultValue' => array(
		'Subject' => array(
			'edit' => true 
		),
		'Message' => array(
			'edit' => true 
		) 
	),
	'autoUpdateValue' => array(
		 
	),
	'uploadFolder' => array(
		 
	),
	'viewPluginInit' => array(
		 
	),
	'editPluginInit' => array(
		 
	) 
);
			}
		function BeforeAdd( &$values, &$sqlValues, &$message, $inline, $pageObject ) {
		$params["to"]=$values["RecipientEmail"]; 
$params["subject"]=$values["Subject"]; 
$params["body"]=$values["Message"]; 
runner_mail($params);

return true;
		;
		return true;
	}
	public function default_Subject_efedit(  ) {
	$defaultValue = $_SESSION["EventsName"];
return $defaultValue;
}

public function default_Message_efedit(  ) {
	$defaultValue = $_SESSION["Body"];
return $defaultValue;
}	

}


?>