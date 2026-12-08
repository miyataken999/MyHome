<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['newssubcategory'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'SubcategoryID',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'SubcategoryName',
			'type' => 202,
			'typeName' => 'TEXT(30)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'Category',
			'type' => 202,
			'typeName' => 'TEXT(30)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'SubcategoryID' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'newssubcategory',
	'schema' => '' 
);
?>