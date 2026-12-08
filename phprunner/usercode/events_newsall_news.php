<?php
class eventclass_newsall_news  extends TableEventsBase {
	
	function init() {
		$this->events = array(
	 
);
		$this->fieldValues = array(
	'filterLimit' => array(
		 
	),
	'mapIcon' => array(
		 
	),
	'viewCustom' => array(
		'Category' => array(
			'view' => true 
		),
		'Subcategory' => array(
			'view' => true 
		) 
	),
	'lookupWhere' => array(
		 
	),
	'viewFileText' => array(
		 
	),
	'defaultValue' => array(
		 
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
	
	public function custom_Category_vfview( $value, $data ) {
	$value="<tr><td class=blackshade colspan=5><font size=2><b>".$value."</b></font></td></tr>";;
return $value;
}

public function custom_Subcategory_vfview( $value, $data ) {
	$value="<tr><td colspan=5><b><u>".$value."</u></b></td></tr>";;
return $value;
}	

}


?>