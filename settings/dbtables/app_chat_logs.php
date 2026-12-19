<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['app_chat_logs'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'chat_id',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'app_id',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'target_record_id',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'sender',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'message',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'sql_used',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'hop_count',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => '0',
			'defaultValue' => '0' 
		),
		array(
			'name' => 'created_at',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'chat_id' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'app_chat_logs',
	'schema' => '' 
);
?>