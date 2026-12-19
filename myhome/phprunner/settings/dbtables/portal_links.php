<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['portal_links'] = array(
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
			'name' => 'link_name',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'category',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'url',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'edition',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => '\'公開版\'',
			'defaultValue' => '公開版' 
		),
		array(
			'name' => 'memo',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'is_active',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => '1',
			'defaultValue' => '1' 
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
	'name' => 'portal_links',
	'schema' => '' 
);
?>