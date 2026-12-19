<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['feature_categories'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'id',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'major_category',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'minor_category',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'sort_order',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => '0',
			'defaultValue' => '0' 
		),
		array(
			'name' => 'description',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'created_at',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => 'datetime(\'now\', \'localtime\')',
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'id' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'feature_categories',
	'schema' => '' 
);
?>