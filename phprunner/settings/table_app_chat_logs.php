<?php
global $runnerTableSettings;
$runnerTableSettings['app_chat_logs'] = array(
	'name' => 'app_chat_logs',
	'shortName' => 'app_chat_logs',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'app_chat_logs',
	'afterAddDetail' => 'app_chat_logs',
	'detailsBadgeColor' => 'db7093',
	'sql' => 'SELECT
	chat_id,
	app_id,
	target_record_id,
	sender,
	message,
	sql_used,
	hop_count,
	created_at
FROM
	app_chat_logs',
	'keyFields' => array( 
		'chat_id' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'chat_id' => array(
			'name' => 'chat_id',
			'goodName' => 'chat_id',
			'strField' => 'chat_id',
			'index' => 1,
			'type' => 3,
			'autoinc' => true,
			'sqlExpression' => 'chat_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'app_id' => array(
			'name' => 'app_id',
			'goodName' => 'app_id',
			'strField' => 'app_id',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'app_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'target_record_id' => array(
			'name' => 'target_record_id',
			'goodName' => 'target_record_id',
			'strField' => 'target_record_id',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'target_record_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'sender' => array(
			'name' => 'sender',
			'goodName' => 'sender',
			'strField' => 'sender',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'sender',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'message' => array(
			'name' => 'message',
			'goodName' => 'message',
			'strField' => 'message',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'message',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'sql_used' => array(
			'name' => 'sql_used',
			'goodName' => 'sql_used',
			'strField' => 'sql_used',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'sql_used',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'hop_count' => array(
			'name' => 'hop_count',
			'goodName' => 'hop_count',
			'strField' => 'hop_count',
			'index' => 7,
			'type' => 3,
			'sqlExpression' => 'hop_count',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		),
		'created_at' => array(
			'name' => 'created_at',
			'goodName' => 'created_at',
			'strField' => 'created_at',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'created_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'app_chat_logs' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	chat_id,
	app_id,
	target_record_id,
	sender,
	message,
	sql_used,
	hop_count,
	created_at
FROM
	app_chat_logs',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'chat_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'chat_id' 
				),
				'encrypted' => false,
				'columnName' => 'chat_id' 
			),
			array(
				'sql' => 'app_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'app_id' 
				),
				'encrypted' => false,
				'columnName' => 'app_id' 
			),
			array(
				'sql' => 'target_record_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'target_record_id' 
				),
				'encrypted' => false,
				'columnName' => 'target_record_id' 
			),
			array(
				'sql' => 'sender',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'sender' 
				),
				'encrypted' => false,
				'columnName' => 'sender' 
			),
			array(
				'sql' => 'message',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'message' 
				),
				'encrypted' => false,
				'columnName' => 'message' 
			),
			array(
				'sql' => 'sql_used',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'sql_used' 
				),
				'encrypted' => false,
				'columnName' => 'sql_used' 
			),
			array(
				'sql' => 'hop_count',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'hop_count' 
				),
				'encrypted' => false,
				'columnName' => 'hop_count' 
			),
			array(
				'sql' => 'created_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'app_chat_logs',
					'name' => 'created_at' 
				),
				'encrypted' => false,
				'columnName' => 'created_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'app_chat_logs',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'app_chat_logs',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'chat_id',
						'app_id',
						'target_record_id',
						'sender',
						'message',
						'sql_used',
						'hop_count',
						'created_at' 
					),
					'name' => 'app_chat_logs' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'chat_id,
	app_id,
	target_record_id,
	sender,
	message,
	sql_used,
	hop_count,
	created_at',
		'fromListSql' => 'FROM
	app_chat_logs',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'app_chat_logs',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'chat_id',
			'app_id',
			'target_record_id',
			'sender',
			'message',
			'sql_used',
			'hop_count',
			'created_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'chat_id',
			'app_id',
			'target_record_id',
			'sender',
			'message',
			'sql_used',
			'hop_count',
			'created_at' 
		) 
	),
	'connId' => 'conn3',
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['app_chat_logs'] = array(
	'tableCaption' => 'App Chat Logs',
	'fieldLabels' => array(
		'chat_id' => 'Chat Id',
		'app_id' => 'App Id',
		'target_record_id' => 'Target Record Id',
		'sender' => 'Sender',
		'message' => 'Message',
		'sql_used' => 'Sql Used',
		'hop_count' => 'Hop Count',
		'created_at' => 'Created At' 
	),
	'fieldTooltips' => array(
		'chat_id' => '',
		'app_id' => '',
		'target_record_id' => '',
		'sender' => '',
		'message' => '',
		'sql_used' => '',
		'hop_count' => '',
		'created_at' => '' 
	),
	'fieldPlaceholders' => array(
		'chat_id' => '',
		'app_id' => '',
		'target_record_id' => '',
		'sender' => '',
		'message' => '',
		'sql_used' => '',
		'hop_count' => '',
		'created_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>